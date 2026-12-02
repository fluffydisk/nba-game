const { admin } = require("./firebase");
const { info, debug, error } = require("./logger");
const { teamsData, playersData, normalizeText } = require("./player-data");
const { buildPublicUserId, isGuestStyleName } = require("./identity");
const { saveOnlineMatchResult } = require("./scores");

module.exports = function registerMultiplayer(io) {
  const rateLimitMap = new Map(); // socketId -> { submitAnswer: lastTs, voteSkip: lastTs, findMatch: lastTs, createRoom: lastTs }

  function checkRateLimit(socketId, action, minIntervalMs) {
    const now = Date.now();
    const entry = rateLimitMap.get(socketId) || {};
    const last = entry[action] || 0;
    if (now - last < minIntervalMs) return false;
    entry[action] = now;
    rateLimitMap.set(socketId, entry);
    return true;
  }

  // Cleanup stale entries periodically
  setInterval(() => {
    const now = Date.now();
    for (const [sid, entry] of rateLimitMap.entries()) {
      // Remove entries older than 5 minutes with no activity
      const latest = Math.max(...Object.values(entry), 0);
      if (now - latest > 5 * 60 * 1000) rateLimitMap.delete(sid);
    }
  }, 60 * 1000);

  function getRandomTeamPair() {
    const shuffled = [...teamsData].sort(() => 0.5 - Math.random());
    return [shuffled[0], shuffled[1]];
  }

  // ==========================================
  // LOBİ VE HAVUZ YÖNETİMİ
  // ==========================================
  let waitingPlayer = null;
  const rooms = {};
  const lobbies = {};

  const LOBBY_TIMEOUT_MS = 10 * 60 * 1000; // 10 dakika sonra terk edilmiş sayılır
  const DEFAULT_WIN_TARGET = 4; // BO7 varsayılan: 4 kazanan seriyi alır
  const ALLOWED_SERIES_LENGTHS = [1, 3, 5, 7];
  const MAX_WRONG_GUESSES = 2; // Bir oyuncunun tur içinde hakkı olan yanlış tahmin sayısı
  const AUTH_REQUIRED_EVENTS = new Set(); // İleride üye-only modlar için event adlarını ekleyin.

  function hasNoGuessesLeft(room, playerId) {
    return (room.wrongGuesses[playerId] || 0) >= MAX_WRONG_GUESSES;
  }

  function canRoundSkipBeApproved(room) {
    return room.players.every((player) => {
      const socketId = player.socketId;
      return room.skipVotes.has(socketId) || hasNoGuessesLeft(room, socketId);
    });
  }

  function computeWinTarget(seriesLength) {
    const len = ALLOWED_SERIES_LENGTHS.includes(parseInt(seriesLength, 10))
      ? parseInt(seriesLength, 10)
      : 7;
    return Math.ceil(len / 2);
  }

  function generateRoomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code;
    do {
      code = Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    } while (lobbies[code]);
    return code;
  }

  function buildPlayerRef(socket) {
    return {
      socketId: socket.id,
      uid: socket.data.user.uid,
      userId: socket.data.user.userId,
      username: socket.data.user.username,
      photoURL: socket.data.user.photoURL || "",
      isGuest: socket.data.user.isGuest
    };
  }

  function getOpponentForPlayer(players, socketId) {
    return players.find((player) => player.socketId !== socketId) || null;
  }

  function ensureAuthForEvent(socket, eventName) {
    if (AUTH_REQUIRED_EVENTS.has(eventName) && socket.data.user.isGuest) {
      socket.emit("authRequired", { event: eventName });
      return false;
    }
    return true;
  }

  function getPublicRoomsList() {
    return Object.values(lobbies)
      .filter((room) => !room.isPrivate && room.status === "waiting")
      .map((room) => ({
        id: room.id,
        name: room.name,
        ownerUsername: room.ownerUsername,
        ownerPhotoURL: room.ownerPhotoURL,
        playerCount: room.players.length,
        maxPlayers: room.maxPlayers
      }));
  }

  function broadcastPublicRooms() {
    io.emit("publicRoomsList", getPublicRoomsList());
  }

  function destroyLobby(lobbyId) {
    delete lobbies[lobbyId];
    broadcastPublicRooms();
  }

  function refreshPlayerRef(player) {
    const liveSocket = io.sockets.sockets.get(player.socketId);
    return liveSocket ? buildPlayerRef(liveSocket) : player;
  }

  function launchMatchFromLobby(lobbyId) {
    const lobby = lobbies[lobbyId];
    lobby.status = "playing";

    const freshPlayers = lobby.players.map(refreshPlayerRef);

    const initialScores = {};
    freshPlayers.forEach((player) => { initialScores[player.socketId] = 0; });

    rooms[lobbyId] = {
      players: freshPlayers,
      roundLocked: false,
      scores: initialScores,
      skipVotes: new Set(),
      wrongGuesses: {},
      winTarget: lobby.winTarget || DEFAULT_WIN_TARGET
    };

    rooms[lobbyId].players.forEach((player) => {
      io.to(player.socketId).emit("matchFound", {
        roomId: lobbyId,
        winTarget: rooms[lobbyId].winTarget,
        me: player,
        opponent: getOpponentForPlayer(rooms[lobbyId].players, player.socketId)
      });
    });
    broadcastPublicRooms();
    startCountdown(lobbyId);
  }

  // Terk edilmiş (stale) lobileri periyodik temizle
  setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const id in lobbies) {
      const lobby = lobbies[id];
      if (lobby.status === "waiting" && now - lobby.createdAt > LOBBY_TIMEOUT_MS) {
        delete lobbies[id];
        changed = true;
      }
    }
    if (changed) broadcastPublicRooms();
  }, 60 * 1000); // her 1 dakikada bir kontrol

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      socket.data.user = { uid: null, userId: "00000000", username: `Guest${Math.floor(1000 + Math.random() * 9000)}`, photoURL: "", isGuest: true };
      return next();
    }
    try {
      const decoded = await admin.auth().verifyIdToken(token);
      const userRecord = await admin.auth().getUser(decoded.uid);
      const claimName = String(decoded.name || "").trim();
      const claimEmailName = String(decoded.email || "").split("@")[0].trim();
      const recordName = String(userRecord.displayName || "").trim();
      const providerRecord = (userRecord.providerData || []).find((p) => String(p?.displayName || "").trim());
      const providerName = String(providerRecord?.displayName || "").trim();
      const username = (!isGuestStyleName(recordName) && recordName)
        || (!isGuestStyleName(providerName) && providerName)
        || claimName
        || claimEmailName
        || `Guest${decoded.uid.slice(0, 4)}`;
      const signInProvider = decoded.firebase && decoded.firebase.sign_in_provider;
      const providerPhotoURL = String(providerRecord?.photoURL || "").trim();
      const photoURL = String(userRecord.photoURL || decoded.picture || providerPhotoURL || "").trim();
      socket.data.user = {
        uid: decoded.uid,
        userId: buildPublicUserId(decoded.uid),
        username,
        photoURL,
        isGuest: signInProvider === "anonymous"
      };
      next();
    } catch (err) {
      error("Token verification failed:", err.message);
      next(new Error("auth_failed"));
    }
  });

  io.on("connection", (socket) => {
    debug("Socket connected:", socket.id);

    // ---- 1. Hızlı Eşleş ----
    socket.on("findMatch", () => {
      if (!ensureAuthForEvent(socket, "findMatch")) return;
      // Rate limit: max 1 per 3 seconds
      if (!checkRateLimit(socket.id, "findMatch", 3000)) {
        socket.emit("rateLimited", { action: "findMatch" });
        return;
      }

      if (waitingPlayer && waitingPlayer.id === socket.id) {
        socket.emit("waitingForOpponent");
        return;
      }

      if (waitingPlayer && waitingPlayer.connected) {
        const roomId = `room_${waitingPlayer.id}_${socket.id}`;
        socket.join(roomId);
        waitingPlayer.join(roomId);

        rooms[roomId] = {
          players: [buildPlayerRef(waitingPlayer), buildPlayerRef(socket)],
          roundLocked: false,
          scores: { [waitingPlayer.id]: 0, [socket.id]: 0 },
          skipVotes: new Set(),
          wrongGuesses: {},
          winTarget: DEFAULT_WIN_TARGET
        };

        waitingPlayer.roomId = roomId;
        socket.roomId = roomId;

        rooms[roomId].players.forEach((player) => {
          io.to(player.socketId).emit("matchFound", {
            roomId,
            winTarget: DEFAULT_WIN_TARGET,
            me: player,
            opponent: getOpponentForPlayer(rooms[roomId].players, player.socketId)
          });
        });
        waitingPlayer = null;
        startCountdown(roomId);
      } else {
        waitingPlayer = socket;
        socket.emit("waitingForOpponent");
      }
    });

    // ---- Rakip Aramayı İptal Et ----
    socket.on("cancelFindMatch", () => {
      if (waitingPlayer === socket) waitingPlayer = null;
    });

    // ---- 2. Oda Kur ----
    socket.on("createRoom", ({ name, password, isPrivate, seriesLength }) => {
      if (!ensureAuthForEvent(socket, "createRoom")) return;
      // Rate limit: max 1 per 3 seconds
      if (!checkRateLimit(socket.id, "createRoom", 3000)) {
        socket.emit("rateLimited", { action: "createRoom" });
        return;
      }

      const roomCode = generateRoomCode();
      const maxPlayers = 2; // Şimdilik sadece 1v1 destekleniyor
      const winTarget = computeWinTarget(seriesLength);

      lobbies[roomCode] = {
        id: roomCode,
        name: (name || "").trim(),
        ownerUsername: socket.data.user.username,
        ownerPhotoURL: socket.data.user.photoURL || "",
        password: isPrivate ? (password || "").trim() : null,
        isPrivate: !!isPrivate,
        hostId: socket.id,
        players: [buildPlayerRef(socket)],
        maxPlayers,
        winTarget,
        status: "waiting",
        createdAt: Date.now()
      };

      socket.join(roomCode);
      socket.roomId = roomCode;

      socket.emit("roomCreated", {
        roomId: roomCode,
        name: lobbies[roomCode].name,
        ownerUsername: lobbies[roomCode].ownerUsername,
        ownerPhotoURL: lobbies[roomCode].ownerPhotoURL
      });
      socket.emit("lobbyPlayersUpdate", { count: 1, maxPlayers });
      if (!isPrivate) broadcastPublicRooms();
    });

    // ---- Lobiyi Terk Et / İptal Et ----
    socket.on("cancelRoom", () => {
      const roomId = socket.roomId;
      const lobby = lobbies[roomId];
      if (!lobby || lobby.status !== "waiting") return;

      if (lobby.hostId === socket.id) {
        socket.to(roomId).emit("lobbyClosedByHost");
        destroyLobby(roomId);
      } else {
        lobby.players = lobby.players.filter((player) => player.socketId !== socket.id);
        io.to(roomId).emit("lobbyPlayersUpdate", { count: lobby.players.length, maxPlayers: lobby.maxPlayers });
        broadcastPublicRooms();
      }

      socket.leave(roomId);
      socket.roomId = null;
    });

    // ---- 3. Public Oda Listesi İste ----
    socket.on("listPublicRooms", () => {
      socket.emit("publicRoomsList", getPublicRoomsList());
    });

    // ---- 4. Odaya Katıl ----
    socket.on("joinRoom", ({ roomId, password }) => {
      if (!ensureAuthForEvent(socket, "joinRoom")) return;
      // Rate limit: max 1 per 3 seconds
      if (!checkRateLimit(socket.id, "joinRoom", 3000)) {
        socket.emit("rateLimited", { action: "joinRoom" });
        return;
      }

      const lobby = lobbies[roomId?.toUpperCase()];

      if (!lobby) {
        socket.emit("joinError", "ROOM_NOT_FOUND");
        return;
      }
      if (lobby.hostId === socket.id) {
        socket.emit("joinError", "CANNOT_JOIN_OWN_ROOM");
        return;
      }
      if (lobby.status !== "waiting") {
        socket.emit("joinError", "ROOM_NOT_WAITING");
        return;
      }
      if (lobby.isPrivate && lobby.password !== (password || "").trim()) {
        socket.emit("joinError", "WRONG_PASSWORD");
        return;
      }

      if (lobby.players.length >= lobby.maxPlayers) {
        socket.emit("joinError", "ROOM_FULL");
        return;
      }

      lobby.players.push(buildPlayerRef(socket));
      socket.join(lobby.id);
      socket.roomId = lobby.id;

      socket.emit("joinedRoom", { roomId: lobby.id, name: lobby.name, ownerUsername: lobby.ownerUsername, ownerPhotoURL: lobby.ownerPhotoURL });
      io.to(lobby.id).emit("lobbyPlayersUpdate", { count: lobby.players.length, maxPlayers: lobby.maxPlayers });
      broadcastPublicRooms();
    });

    // ---- Host Oyunu Başlatır ----
    socket.on("startLobbyMatch", () => {
      if (!ensureAuthForEvent(socket, "startLobbyMatch")) return;

      const roomId = socket.roomId;
      const lobby = lobbies[roomId];
      if (!lobby || lobby.hostId !== socket.id) return;
      if (lobby.players.length < 2) return;
      launchMatchFromLobby(roomId);
    });

    // ---- 5. Cevap Gönderme ----
    socket.on("submitAnswer", ({ answer }) => {
      // Rate limit: max 1 per 500ms
      if (!checkRateLimit(socket.id, "submitAnswer", 500)) return;

      const roomId = socket.roomId;
      const room = rooms[roomId];
      if (!room || room.roundLocked) return;

      const myWrongCount = room.wrongGuesses[socket.id] || 0;
      if (myWrongCount >= MAX_WRONG_GUESSES) return; // hakkı bitmiş oyuncudan gelen cevabı yok say

      const submittedGuess = String(answer || "").trim().slice(0, 80);

      const normalizedGuess = normalizeText(submittedGuess);
      const foundPlayer = playersData.find((p) => normalizeText(p.name) === normalizedGuess);

      // Only broadcast the guess bubble for names that actually exist in our
      // player database. Anything else (junk text, slurs, arbitrary strings)
      // is silently ignored — it never reaches other clients and can't win
      // the round either, since isCorrect below already requires foundPlayer.
      if (!foundPlayer) return;

      io.to(roomId).emit("guessSubmitted", { playerId: socket.id, playerName: foundPlayer.name });

      const isCorrect =
        foundPlayer &&
        foundPlayer.teams.includes(room.teamA.abbr) &&
        foundPlayer.teams.includes(room.teamB.abbr);

      if (isCorrect) {
        room.roundLocked = true;
        room.scores[socket.id]++;
        room.skipVotes.clear();

        const guessPayload = {
          winnerId: socket.id,
          scores: room.scores,
          playerName: foundPlayer.name,
          teamA: room.teamA,
          teamB: room.teamB
        };

        if (room.scores[socket.id] >= room.winTarget) {
          io.to(roomId).emit("seriesOver", guessPayload);

          // Firestore'a sonucu kaydet
          const winnerPlayer = room.players.find(p => p.socketId === socket.id);
          const loserPlayer = room.players.find(p => p.socketId !== socket.id);
          if (winnerPlayer && loserPlayer) {
            const opponentId = Object.keys(room.scores).find((id) => id !== socket.id);
            const winnerScore = room.scores[socket.id] || 0;
            const loserScore = opponentId ? room.scores[opponentId] : 0;
            saveOnlineMatchResult(winnerPlayer, loserPlayer, winnerScore, loserScore, room.winTarget);
          }

          delete rooms[roomId];
          delete lobbies[roomId];
          broadcastPublicRooms();
        } else {
          io.to(roomId).emit("roundResult", guessPayload);
          setTimeout(() => startCountdown(roomId), 2000);
        }
      } else {
        room.wrongGuesses[socket.id] = myWrongCount + 1;
        const attemptsLeft = Math.max(0, MAX_WRONG_GUESSES - room.wrongGuesses[socket.id]);

        socket.emit("wrongAnswer", { attemptsLeft });

        if (attemptsLeft <= 0) {
          socket.emit("outOfGuesses");
          socket.to(roomId).emit("opponentOutOfGuesses");

          const allOut = room.players.every((player) => (room.wrongGuesses[player.socketId] || 0) >= MAX_WRONG_GUESSES);
          if (allOut && !room.roundLocked) {
            room.roundLocked = true;
            io.to(roomId).emit("roundSkipped", { scores: room.scores });
            setTimeout(() => startCountdown(roomId), 2000);
          }
        }
      }
    });

    // ---- 6. Takımı Atla Oylaması ----
    socket.on("voteSkip", () => {
      // Rate limit: max 1 per 2 seconds
      if (!checkRateLimit(socket.id, "voteSkip", 2000)) return;

      const roomId = socket.roomId;
      const room = rooms[roomId];
      if (!room || room.roundLocked) return;

      room.skipVotes.add(socket.id);
      io.to(roomId).emit("skipVoteActivity", { playerId: socket.id });

      if (canRoundSkipBeApproved(room)) {
        room.skipVotes.clear();
        startCountdown(roomId);
      } else {
        room.players
          .filter((player) => player.socketId !== socket.id)
          .forEach((player) => io.to(player.socketId).emit("skipRequested"));
        socket.emit("skipVoteRegistered");
      }
    });

    // ---- 7. Maçı Terk Et ----
    socket.on("leaveMatch", () => {
      const roomId = socket.roomId;
      const room = rooms[roomId];
      if (!room) return;

      room.players = room.players.filter((player) => player.socketId !== socket.id);
      socket.to(roomId).emit("opponentLeft");

      if (room.players.length <= 1) delete rooms[roomId];

      socket.leave(roomId);
      socket.roomId = null;
    });

    // ---- 8. Bağlantı Koptuğunda ----
    socket.on("disconnect", () => {
      if (waitingPlayer === socket) waitingPlayer = null;
      const roomId = socket.roomId;

      if (roomId && lobbies[roomId] && lobbies[roomId].status === "waiting") {
        const lobby = lobbies[roomId];
        if (lobby.hostId === socket.id) {
          socket.to(roomId).emit("lobbyClosedByHost");
          destroyLobby(roomId);
        } else {
          lobby.players = lobby.players.filter((player) => player.socketId !== socket.id);
          io.to(roomId).emit("lobbyPlayersUpdate", { count: lobby.players.length, maxPlayers: lobby.maxPlayers });
          broadcastPublicRooms();
        }
      }

      if (roomId && rooms[roomId]) {
        socket.to(roomId).emit("opponentDisconnected");
        delete rooms[roomId];
        delete lobbies[roomId];
      }
    });
  });

  // ==========================================
  // SENKRONİZE GERİ SAYIM
  // ==========================================
  function startCountdown(roomId) {
    const room = rooms[roomId];
    if (!room) return;

    const [teamA, teamB] = getRandomTeamPair();
    room.teamA = teamA;
    room.teamB = teamB;
    room.roundLocked = false;
    room.wrongGuesses = {};

    io.to(roomId).emit("newRound", { teamA, teamB });

    let count = 3;
    io.to(roomId).emit("countdownTick", count);

    const interval = setInterval(() => {
      count--;
      if (count <= 0) {
        clearInterval(interval);
        io.to(roomId).emit("countdownDone");
      } else {
        io.to(roomId).emit("countdownTick", count);
      }
    }, 1000);
  }
};
