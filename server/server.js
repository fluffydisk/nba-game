const express = require("express");
const compression = require("compression");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const sharp = require("sharp"); // npm install sharp
const { initializeApp, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp, FieldValue } = require("firebase-admin/firestore");
const { debug, info, warn, error } = require("./logger");
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
const firebaseApp = initializeApp({ credential: cert(serviceAccount) });
const admin = {
  auth: () => getAuth(firebaseApp),
  firestore: () => getFirestore(firebaseApp)
};
const db = admin.firestore();

// Ortak token dogrulama + kullanici profili cikarma (tekrar eden kod icin)
async function getVerifiedUser(token) {
  const decoded = await admin.auth().verifyIdToken(token);
  const userRecord = await admin.auth().getUser(decoded.uid);
  const username = String(userRecord.displayName || decoded.email?.split("@")[0] || "Guest").trim();
  const photoURL = String(userRecord.photoURL || "").trim();
  return { decoded, userRecord, username, photoURL };
}

// ==========================================
// ADMIN GUARD
// isAdmin is NEVER trusted from the client. It is looked up fresh on
// every request from the users/{uid} Firestore document, which can only
// ever be written by this server (see firestore.rules: write: if false).
// ==========================================
async function requireAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ error: "no_token" });

    const decoded = await admin.auth().verifyIdToken(token);
    const userDoc = await db.collection("users").doc(decoded.uid).get();
    const isAdmin = userDoc.exists && userDoc.data().isAdmin === true;

    if (!isAdmin) {
      warn(`Admin guard: denied uid=${decoded.uid} on ${req.method} ${req.path}`);
      return res.status(403).json({ error: "forbidden" });
    }

    req.adminUid = decoded.uid;
    next();
  } catch (err) {
    error("Admin guard error:", err.message);
    res.status(401).json({ error: "auth_failed" });
  }
}

const ALLOWED_ORIGINS = [
  "https://hoopknowledge.com",
  "https://www.hoopknowledge.com",
  "http://localhost:5000",
  "http://127.0.0.1:5000"
];

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: ALLOWED_ORIGINS },
  pingInterval: 10000,
  pingTimeout: 8000
});

app.use(compression());
app.use(express.json());
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// Every /api/admin/* route (present and future) is gated here, once,
// instead of relying on each route remembering to add requireAdmin.
app.use("/api/admin", requireAdmin);

// ==========================================
// RATE LIMITING (per-socket in-memory)
// ==========================================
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

// ==========================================
// VERİ YÜKLEME
// ==========================================
// Single source of truth: master-players.json is now server-side only (not public-facing)
const playersDataPath = path.join(__dirname, "data", "master-players.json");
const teamsPath = path.join(__dirname, "data", "teams.json");
const playersData = JSON.parse(fs.readFileSync(playersDataPath, "utf8"));
const teamsData = JSON.parse(fs.readFileSync(teamsPath, "utf8"));

// ==========================================
// REST API: PLAYER & WHO AM I ENDPOINTS
// ==========================================
const whoamiSessions = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [sid, session] of whoamiSessions.entries()) {
    if (now - session.createdAt > 30 * 60 * 1000) whoamiSessions.delete(sid);
  }
}, 5 * 60 * 1000);

app.get("/api/players/search", (req, res) => {
  const q = normalizeText(req.query.q || "");
  if (!q || q.length < 1) return res.json([]);
  const limit = Math.min(parseInt(req.query.limit || "10", 10), 20);
  const matches = [];

  for (const player of playersData) {
    const nameNorm = normalizeText(player.display_name || player.name || "");
    const plainNameNorm = normalizeText(player.name || "");
    const aliasMatches = Array.isArray(player.aliases) && player.aliases.some((a) => normalizeText(a).includes(q));
    if (nameNorm.includes(q) || plainNameNorm.includes(q) || aliasMatches) {
      matches.push({
        id: player.id,
        name: player.name || "",
        display_name: player.display_name || player.name || "",
        aliases: Array.isArray(player.aliases) ? player.aliases : [],
        headshot_url: player.media?.headshot_url || "",
        media: player.media || {},
        profile: player.profile || {},
        awards: player.awards || {},
        difficulty: player.difficulty || "",
        team: Array.isArray(player.teams) ? player.teams[0] : "",
        teams: Array.isArray(player.teams) ? player.teams : [],
        career_stints: player.career_stints || []
      });
      if (matches.length >= limit) break;
    }
  }
  res.json(matches);
});

// ==========================================
// API: Players by Team
// Filters players who have played for a team (career_stints + teams fallback)
// ==========================================
app.get("/api/players/team/:teamAbbr", (req, res) => {
  const { teamAbbr } = req.params;
  const abbr = String(teamAbbr || "").toUpperCase().trim();
  if (!abbr || abbr.length !== 3) return res.status(400).json({ error: "invalid_team_abbr" });

  const pool = playersData.filter((p) => {
    const inCareerStints = Array.isArray(p.career_stints) && p.career_stints.some((s) => s.team === abbr);
    const inLegacyTeams = Array.isArray(p.teams) && p.teams.includes(abbr);
    return inCareerStints || inLegacyTeams;
  });

  res.json(pool);
});

// Count how many players have played for BOTH teams (used by crossover challenges)
app.get("/api/players/count", (req, res) => {
  const teamA = String(req.query.teamA || "").toUpperCase().trim();
  const teamB = String(req.query.teamB || "").toUpperCase().trim();
  let count = 0;
  if (teamA && teamB) {
    count = playersData.filter((p) => {
      const list = Array.isArray(p.teams) ? p.teams : (p.career_stints || []).map((s) => s.team);
      return list.includes(teamA) && list.includes(teamB);
    }).length;
  }
  res.json({ count });
});

app.post("/api/whoami/start", (req, res) => {
  const { team, difficulty } = req.body || {};
  if (!team) return res.status(400).json({ error: "team_required" });

  let pool = playersData.filter((p) =>
    Array.isArray(p.career_stints) && p.career_stints.some((s) => s.team === team)
  );
  if (difficulty === "easy") pool = pool.filter((p) => p.difficulty === "easy");
  if (pool.length === 0) return res.status(404).json({ error: "no_players_found" });

  const targetPlayer = pool[Math.floor(Math.random() * pool.length)];
  const sessionId = "w_" + crypto.randomBytes(8).toString("hex");

  whoamiSessions.set(sessionId, {
    targetPlayer,
    team,
    difficulty,
    createdAt: Date.now()
  });

  res.json({
    sessionId,
    stints: targetPlayer.career_stints || []
  });
});

app.post("/api/whoami/guess", (req, res) => {
  const { sessionId, guess } = req.body || {};
  const session = whoamiSessions.get(sessionId);
  if (!session) return res.status(404).json({ error: "invalid_or_expired_session" });

  const target = session.targetPlayer;
  const rawGuess = String(guess || "").trim();
  const normGuess = normalizeText(rawGuess);

  const guessedPlayer = playersData.find((p) => {
    if (normalizeText(p.display_name || p.name) === normGuess) return true;
    return Array.isArray(p.aliases) && p.aliases.some((a) => normalizeText(a) === normGuess);
  });

  if (!guessedPlayer) return res.status(400).json({ error: "player_not_found" });

  const isMatch = normalizeText(guessedPlayer.display_name || guessedPlayer.name) === normalizeText(target.display_name || target.name);

  res.json({
    isCorrect: isMatch,
    guessedPlayer,
    targetName: isMatch ? (target.display_name || target.name) : null
  });
});

// ==========================================
// PAYLAŞIM (SHARE) KAYITLARI
// ==========================================
const SHARES_FILE = path.join(__dirname, "data/shares.json");

function loadShares() {
  try {
    return JSON.parse(fs.readFileSync(SHARES_FILE, "utf-8"));
  } catch (err) {
    return {};
  }
}

function saveShares(shares) {
  fs.writeFileSync(SHARES_FILE, JSON.stringify(shares, null, 2));
}

let sharesCache = loadShares();

function escapeXml(str) {
  return String(str).replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case "<": return "&lt;";
      case ">": return "&gt;";
      case "&": return "&amp;";
      case "'": return "&apos;";
      case '"': return "&quot;";
      default: return c;
    }
  });
}

function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/ı/g, "i").replace(/i̇/g, "i")
    .replace(/ş/g, "s").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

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

// ISO 8601 hafta numarasi + ait oldugu yil.
// Orn: 2026-01-01 -> {year:2025, week:1} (onceki yilin son haftasina ait).
function getIsoWeek(date) {
  const t = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = (t.getUTCDay() + 6) % 7; // Pazartesi=0 ... Pazar=6
  t.setUTCDate(t.getUTCDate() - day + 3); // icinde bulunulan haftanin Persembe'ye git
  const firstThursday = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round((t - firstThursday) / (7 * 24 * 3600 * 1000));
  return { year: t.getUTCFullYear(), week };
}

function buildPublicUserId(uid) {
  const source = String(uid || "");
  if (!source) return "00000000";
  let hash = 0;
  for (let i = 0; i < source.length; i++) {
    hash = ((hash * 31) + source.charCodeAt(i)) % 100000000;
  }
  return String(hash).padStart(8, "0");
}

function isGuestStyleName(name) {
  const normalized = String(name || "").trim().toLowerCase();
  return normalized === "guest" || normalized === "misafir" || /^guest\d{2,}$/.test(normalized) || /^misafir\d{2,}$/.test(normalized);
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

// ==========================================
// FIRESTORE YAZMA ISLEMLERI
// ==========================================
async function saveOnlineMatchResult(winner, loser, winnerScore, loserScore, winTarget) {
  try {
    const now = Timestamp.now();
    const matchData = {
      winnerId: winner.uid,
      winnerUsername: winner.username,
      winnerPhotoURL: winner.photoURL || "",
      loserId: loser.uid,
      loserUsername: loser.username,
      loserPhotoURL: loser.photoURL || "",
      winnerScore,
      loserScore,
      winTarget,
      createdAt: now
    };

    const matchRef = db.collection("leaderboards").doc("online").collection("scores").doc(`${winner.uid}_${Date.now()}`);
    // TODO: 1v1 online modda da coin kazanma implementasyonu — suanda sadece Time Rush POST /api/score/timeattack uzerinden coin kazandiriyor
    const winnerStatsRef = db.collection("userStats").doc(winner.uid);
    const loserStatsRef = db.collection("userStats").doc(loser.uid);

    // Mac kaydi (This Week listesi bunu okur) ve kariyer istatistigi (All-Time
    // listesi bunu okur) artik AYNI transaction icinde yaziliyor. Biri
    // basarisiz olursa ikisi de geri aliniyor - iki liste birbirinden
    // asla sapamiyor.
    await db.runTransaction(async (tx) => {
      const [winnerDoc, loserDoc] = await Promise.all([tx.get(winnerStatsRef), tx.get(loserStatsRef)]);
      const wPrev = winnerDoc.exists ? winnerDoc.data() : {};
      const lPrev = loserDoc.exists ? loserDoc.data() : {};

      const wRoundsWon = (wPrev.roundsWon || 0) + winnerScore;
      const wRoundsLost = (wPrev.roundsLost || 0) + loserScore;
      const wPlayed = wRoundsWon + wRoundsLost;

      const lRoundsWon = (lPrev.roundsWon || 0) + loserScore;
      const lRoundsLost = (lPrev.roundsLost || 0) + winnerScore;
      const lPlayed = lRoundsWon + lRoundsLost;

      tx.set(matchRef, matchData);

      tx.set(winnerStatsRef, {
        onlineWins: FieldValue.increment(1),
        roundsWon: wRoundsWon,
        roundsLost: wRoundsLost,
        netPoints: wRoundsWon - wRoundsLost,
        winPercentage: wPlayed > 0 ? wRoundsWon / wPlayed : 0,
        lastGameAt: now
      }, { merge: true });

      tx.set(loserStatsRef, {
        onlineLosses: FieldValue.increment(1),
        roundsWon: lRoundsWon,
        roundsLost: lRoundsLost,
        netPoints: lRoundsWon - lRoundsLost,
        winPercentage: lPlayed > 0 ? lRoundsWon / lPlayed : 0,
        lastGameAt: now
      }, { merge: true });
    });

    // Kimlik (username/photoURL) SADECE users/{uid} dokumaninda tutulur.
    await Promise.all([
      syncUserProfile(winner.uid, winner.username, winner.photoURL),
      syncUserProfile(loser.uid, loser.username, loser.photoURL)
    ]);

    info(`Online match saved — winner: ${winner.username} vs loser: ${loser.username}`);
  } catch (err) {
    error("Online match save failed:", err.message);
  }
}

async function saveTimeAttackScore(uid, username, photoURL, score, coins = 0) {
  try {
    const now = Timestamp.now();
    await db.collection("leaderboards").doc("timeAttack").collection("scores").doc(`${uid}_${Date.now()}`).set({
      userId: uid,
      username,
      photoURL: photoURL || "",
      score,
      coins: coins > 0 ? coins : null,
      createdAt: now
    });

    // Kullanici istatistiklerini guncelle (username/photoURL burada TUTULMAZ)
    const statsRef = db.collection("userStats").doc(uid);
    const statsDoc = await statsRef.get();

    if (statsDoc.exists) {
      // Mevcut dokümanı güncelle
      const data = statsDoc.data();
      const currentBest = data.bestTimeAttackScore || 0;
      await statsRef.update({
        totalTimeAttackGames: FieldValue.increment(1),
        bestTimeAttackScore: score > currentBest ? score : currentBest,
        lastGameAt: now
      });
    } else {
      // Yeni doküman oluştur (increment kullanmadan direkt değerlerle)
      await statsRef.set({
        totalTimeAttackGames: 1,
        bestTimeAttackScore: score,
        lastGameAt: now
      });
    }

    await syncUserProfile(uid, username, photoURL);

    info(`TimeAttack score saved — ${username}: ${score}`);
  } catch (err) {
    error("TimeAttack score save failed:", err.message);
  }
}

// Skor kayitlarindaki username/photoURL alanlarini userStats koleksiyonundan
// GUNCEL degerlerle "join" eder. userId, tum skor/submission dokumanlarinda
// zaten mevcut (leaderboards/*/scores, challenges/*/submissions).
async function attachCurrentProfiles(scores) {
  const userIds = [...new Set(scores.map((s) => s.userId).filter(Boolean))];
  if (userIds.length === 0) return scores;

  const profileMap = new Map();
  const CHUNK = 300; // Firestore getAll() icin guvenli parca boyutu
  for (let i = 0; i < userIds.length; i += CHUNK) {
    // DUZELTME: username/photoURL SADECE "users" koleksiyonunda tutulur
    // (bkz. syncUserProfile). Burada yanlislikla "userStats" okunuyordu -
    // o koleksiyonda hic username alani yok, bu yuzden join herkes icin
    // (sadece misafirler icin degil) hep bos donuyordu.
    const chunk = userIds.slice(i, i + CHUNK).map((uid) => db.collection("users").doc(uid));
    const docs = await db.getAll(...chunk);
    docs.forEach((doc) => {
      if (doc.exists) profileMap.set(doc.id, doc.data());
    });
  }

  return scores.map((s) => {
    const current = profileMap.get(s.userId);
    // users/{uid} dokumani yoksa (silinmis hesap veya hic senkronize
    // olmamis bir misafir) satiri ASLA atlama - guvenli bir varsayilan
    // isimle All-Time / This Week listesinde tut.
    if (!current) {
      return { ...s, username: s.username || "Guest" };
    }
    return {
      ...s,
      username: current.username || s.username || "Guest",
      photoURL: current.photoURL || s.photoURL || ""
    };
  });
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

// ==========================================
// API ENDPOINT'LERİ
// ==========================================

// Time Attack skoru kaydet (client tarafindan cagrilir)
app.post("/api/score/timeattack", express.json(), async (req, res) => {
  const { token, score, coins } = req.body || {};
  if (!token || score === undefined || score === null) {
    return res.status(400).json({ error: "missing_token_or_score" });
  }
  try {
    const { decoded, username, photoURL } = await getVerifiedUser(token);
    await saveTimeAttackScore(decoded.uid, username, photoURL, score, coins || 0);
    if (typeof coins === "number" && coins > 0) {
      await db.collection("users").doc(decoded.uid).set(
        { coins: FieldValue.increment(coins), updatedAt: Timestamp.now() },
        { merge: true }
      );
    }
    res.json({ success: true });
  } catch (err) {
    error("TimeAttack score save failed:", err);
    res.status(401).json({ error: "auth_failed" });
  }
});

// ==========================================
// PROFIL BILGISI (GET /api/profile/me)
// Kullanici avatar'i, coin'leri, oyun gecmisi ve istatistiklerini dondurur.
// ==========================================
app.get("/api/profile/me", async (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ error: "no_token" });

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    const uid = decoded.uid;

    const [userDoc, statsDoc] = await Promise.all([
      db.collection("users").doc(uid).get(),
      db.collection("userStats").doc(uid).get()
    ]);

    const userData = userDoc.exists ? userDoc.data() : {};
    const statsData = statsDoc.exists ? statsDoc.data() : {};

    // Son 20 oyun gecmisi
    const recentGamesSnapshot = await db.collection("gameHistory")
      .doc(uid).collection("games")
      .orderBy("createdAt", "desc")
      .limit(20)
      .get();

    const recentGames = [];
    recentGamesSnapshot.forEach((doc) => {
      const d = doc.data();
      recentGames.push({
        id: doc.id,
        mode: d.mode || "unknown",
        score: d.score ?? null,
        result: d.result || null,
        opponent: d.opponent || null,
        date: d.createdAt ? d.createdAt.toDate().toISOString() : null
      });
    });

    res.json({
      username: userData.username || decoded.name || (decoded.email || "").split("@")[0] || "Player",
      photoURL: userData.photoURL || "",
      coins: typeof userData.coins === "number" ? userData.coins : 0,
      stats: {
        totalTimeAttackGames: statsData.totalTimeAttackGames || 0,
        bestTimeAttackScore: statsData.bestTimeAttackScore || 0
      },
      recentGames
    });
  } catch (err) {
    error("Profile fetch error:", err.message);
    if (err?.code === "auth/id-token-expired") return res.status(401).json({ error: "auth_failed" });
    res.status(500).json({ error: "profile_fetch_failed" });
  }
});

// ==========================================
// PROFIL GUNCELLEME (Identity Update)
// ==========================================
function sanitizeUsername(raw) {
  return String(raw || "").trim().slice(0, 24);
}

function isValidAvatarUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return true; // bos = avatar kaldirilsin
  if (value.length > 500) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

// usernames/{normalizedName} dokumani = tekillik kilidi. doc verisi { uid }.
// Transaction icinde okunup yazilir, boylece iki es zamanli istek ayni ismi
// asla ayni anda alamaz (basit "query then write" burada YETERSIZ kalirdi).
async function reserveUsername(uid, rawUsername) {
  const normalized = String(rawUsername || "").trim().toLowerCase();
  if (!normalized) throw Object.assign(new Error("invalid_username"), { code: "invalid_username" });

  const userRef = db.collection("users").doc(uid);
  const newNameRef = db.collection("usernames").doc(normalized);

  await db.runTransaction(async (tx) => {
    const [userSnap, nameSnap] = await Promise.all([tx.get(userRef), tx.get(newNameRef)]);

    if (nameSnap.exists && nameSnap.data().uid !== uid) {
      throw Object.assign(new Error("username_taken"), { code: "username_taken" });
    }

    const previousNormalized = userSnap.exists ? String(userSnap.data().usernameNormalized || "") : "";
    if (previousNormalized && previousNormalized !== normalized) {
      tx.delete(db.collection("usernames").doc(previousNormalized));
    }

    tx.set(newNameRef, { uid, updatedAt: Timestamp.now() });
  });
}

// Kullanicinin GUNCEL kimligini (username/photoURL) tek yerde, users/{uid} dokumaninda
// tutar. Leaderboard join'inin okudugu TEK kaynak budur.
async function syncUserProfile(uid, username, photoURL) {
  const userRef = db.collection("users").doc(uid);

  // Not: kullanici adi essiz olmak zorunda degil - birden fazla hesap
  // ayni ismi kullanabilir (reserveUsername kasitli olarak cagrilmiyor).

  const payload = {
    username: username || "",
    usernameNormalized: String(username || "").trim().toLowerCase(),
    photoURL: photoURL || "",
    updatedAt: Timestamp.now()
  };

  const existing = await userRef.get();
  if (!existing.exists) {
    payload.isAdmin = false;
  }

  await userRef.set(payload, { merge: true });
}

app.post("/api/user/update", express.json(), async (req, res) => {
  const { token, username, photoURL } = req.body || {};
  if (!token) return res.status(400).json({ error: "missing_token" });

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    const uid = decoded.uid;

    const updates = {};
    if (username !== undefined) {
      const cleanUsername = sanitizeUsername(username);
      if (cleanUsername.length < 2) {
        return res.status(400).json({ error: "invalid_username" });
      }
      updates.displayName = cleanUsername;
    }
    if (photoURL !== undefined) {
      if (!isValidAvatarUrl(photoURL)) {
        return res.status(400).json({ error: "invalid_photo_url" });
      }
      updates.photoURL = String(photoURL || "").trim() || null;
    }
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "no_fields_to_update" });
    }

    // Firebase Auth kaydini guncelle - kimlik verisinin tek kaynagi burasi
    const updatedRecord = await admin.auth().updateUser(uid, updates);

    // Profilin TEK kaynagi: users/{uid}. Stats dokumaninda username hicbir zaman TUTULMAZ.
    await syncUserProfile(uid, updatedRecord.displayName || "", updatedRecord.photoURL || "");

    res.json({
      success: true,
      username: updatedRecord.displayName || "",
      photoURL: updatedRecord.photoURL || ""
    });
  } catch (err) {
    error("User update error:", err);
    if (err?.code === "auth/id-token-expired" || err?.code === "auth/argument-error") {
      return res.status(401).json({ error: "auth_failed" });
    }
    res.status(500).json({ error: "update_failed" });
  }
});

// ==========================================
// ACCOUNT DELETION (DSGVO Art. 17 - Recht auf Löschung)
// Kullaniciya ait tum Firestore verilerini ve Firebase Auth kaydini
// kalici olarak siler. Geri alinamaz - client tarafinda onay zaten alinmis
// olmali (bkz. script.js showConfirm).
// ==========================================
async function deleteCollectionDocs(query) {
  const snapshot = await query.get();
  if (snapshot.empty) return;
  const batch = db.batch();
  snapshot.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
}

async function deleteUserData(uid) {
  const stepErrors = [];

  try {
    await deleteCollectionDocs(db.collection("gameHistory").doc(uid).collection("games"));
    await db.collection("gameHistory").doc(uid).delete();
  } catch (err) {
    stepErrors.push("gameHistory");
    error(`deleteUserData[${uid}] gameHistory step failed:`, err.message);
  }

  try {
    await db.collection("userStats").doc(uid).delete();
  } catch (err) {
    stepErrors.push("userStats");
    error(`deleteUserData[${uid}] userStats step failed:`, err.message);
  }

  try {
    await db.collection("users").doc(uid).delete();
  } catch (err) {
    stepErrors.push("users");
    error(`deleteUserData[${uid}] users step failed:`, err.message);
  }

  try {
    await deleteCollectionDocs(
      db.collection("leaderboards").doc("timeAttack").collection("scores").where("userId", "==", uid)
    );
  } catch (err) {
    stepErrors.push("leaderboards");
    error(`deleteUserData[${uid}] leaderboards step failed:`, err.message);
  }

  try {
    await deleteCollectionDocs(db.collectionGroup("submissions").where("userId", "==", uid));
  } catch (err) {
    stepErrors.push("challengeSubmissions");
    error(
      `deleteUserData[${uid}] challenge submissions step failed ` +
      `(missing Firestore collection-group index — create in Firebase Console > Firestore > Indexes):`,
      err.message
    );
  }

  // En kritik adim: Auth kaydi. Bu basarisiz olursa yukarida veri kismen silinmis
  // olsa bile hata firlatilir, cunku kullanici hala giris yapabiliyor demektir.
  await admin.auth().deleteUser(uid);

  if (stepErrors.length > 0) {
    warn(`deleteUserData[${uid}] completed but these steps failed: ${stepErrors.join(", ")}`);
  }
}

app.post("/api/account/delete", express.json(), async (req, res) => {
  const { token } = req.body || {};
  if (!token) return res.status(400).json({ error: "missing_token" });

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    await deleteUserData(decoded.uid);
    info(`Account deleted — uid=${decoded.uid}`);
    res.json({ success: true });
  } catch (err) {
    error("Account delete error:", err);
    if (err?.code === "auth/id-token-expired" || err?.code === "auth/argument-error") {
      return res.status(401).json({ error: "auth_failed" });
    }
    res.status(500).json({ error: "delete_failed" });
  }
});

// ==========================================
// LOGIN-TIME PROFILE SYNC
// Ensures users/{uid} exists immediately after a real (non-anonymous)
// sign-in, instead of only being created lazily the first time the user
// finishes a game or submits a challenge. Idempotent - safe to call on
// every login, does not overwrite isAdmin (see syncUserProfile).
// ==========================================
app.post("/api/user/sync-profile", express.json(), async (req, res) => {
  const authHeader = req.headers.authorization || "";

  if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
          error: "missing_token"
      });
  }

  const token = authHeader.substring(7);

  const decoded =
      await admin.auth().verifyIdToken(token);

  const uid = decoded.uid;
  if (!token) return res.status(400).json({ error: "missing_token" });

  try {
    const { decoded, username, photoURL } = await getVerifiedUser(token);
    await syncUserProfile(decoded.uid, username, photoURL);
    res.json({ success: true });
  } catch (err) {
    error("Login sync error:", err.message);
    if (err?.code === "username_taken") {
      return res.status(409).json({ error: "username_taken" });
    }
    if (err?.code === "auth/id-token-expired" || err?.code === "auth/argument-error") {
      return res.status(401).json({ error: "auth_failed" });
    }
    res.status(500).json({ error: "sync_failed" });
  }
});

// Liderlik tablosu oku
app.get("/api/leaderboard/:mode/:limit?", async (req, res) => {
  const mode = req.params.mode;
  const limit = Math.min(parseInt(req.params.limit) || 50, 100);
  const timeframe = req.query.timeframe === "weekly" ? "weekly" : "all";
  const allowedModes = ["timeAttack", "online"];

  if (!allowedModes.includes(mode)) {
    return res.status(400).json({ error: "invalid_mode" });
  }

  try {
    if (mode === "online") {
      if (timeframe === "weekly") {
        // userStats kariyer boyunca birikimli oldugu icin haftalik veriyi veremez.
        // Bunun yerine son 7 gunun ham mac kayitlarini (leaderboards/online/scores)
        // okuyup kullanici bazinda bellek icinde topluyoruz.
        const weekAgo = Timestamp.fromMillis(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const weeklySnapshot = await db.collection("leaderboards")
          .doc("online")
          .collection("scores")
          .where("createdAt", ">=", weekAgo)
          .orderBy("createdAt", "desc")
          .limit(500)
          .get();

        const statsByUser = {};
        weeklySnapshot.forEach(doc => {
          const d = doc.data();
          const w = (statsByUser[d.winnerId] = statsByUser[d.winnerId] || { userId: d.winnerId, roundsWon: 0, roundsLost: 0 });
          w.roundsWon += d.winnerScore || 0;
          w.roundsLost += d.loserScore || 0;
          const l = (statsByUser[d.loserId] = statsByUser[d.loserId] || { userId: d.loserId, roundsWon: 0, roundsLost: 0 });
          l.roundsWon += d.loserScore || 0;
          l.roundsLost += d.winnerScore || 0;
        });

        let weeklyScores = Object.values(statsByUser).map((s) => {
          const played = s.roundsWon + s.roundsLost;
          return {
            id: s.userId,
            userId: s.userId,
            username: "",
            photoURL: "",
            roundsWon: s.roundsWon,
            roundsLost: s.roundsLost,
            netPoints: s.roundsWon - s.roundsLost,
            winPercentage: played > 0 ? s.roundsWon / played : 0
          };
        });

        weeklyScores = await attachCurrentProfiles(weeklyScores);
        weeklyScores.sort((a, b) => (b.netPoints - a.netPoints) || (b.winPercentage - a.winPercentage));
        weeklyScores = weeklyScores.slice(0, limit);

        return res.json(weeklyScores);
      }

      // Kariyer bazli agregasyon: her kullanici userId ile TEK satir. Stats dokumaninda
      // username/photoURL YOKTUR - asagida users koleksiyonundan dinamik "join" edilir.
      // ONEMLI: All-Time sorgusuna KASITLI OLARAK hicbir tarih/createdAt filtresi
      // eklenmiyor - tum koleksiyon taraniyor. Buraya "where(createdAt >= ...)"
      // gibi bir sinir eklemek All-Time listesini haftalik listeye indirger, YAPMAYIN.
      const snapshot = await db.collection("userStats")
        .orderBy("netPoints", "desc")
        .limit(Math.min(limit * 3, 300))
        .get();

      let scores = [];
      snapshot.forEach(doc => {
        const d = doc.data();
        scores.push({
          id: doc.id,
          userId: doc.id,
          username: "",
          photoURL: "",
          roundsWon: d.roundsWon || 0,
          roundsLost: d.roundsLost || 0,
          netPoints: d.netPoints || 0,
          winPercentage: d.winPercentage || 0
        });
      });

      scores = await attachCurrentProfiles(scores); // users/{userId} -> dinamik isim/foto join
      scores.sort((a, b) => (b.netPoints - a.netPoints) || (b.winPercentage - a.winPercentage));
      scores = scores.slice(0, limit);

      return res.json(scores);
    }

    let scoresQuery = db.collection("leaderboards")
      .doc(mode)
      .collection("scores");

    if (timeframe === "weekly") {
      const weekAgo = Timestamp.fromMillis(Date.now() - 7 * 24 * 60 * 60 * 1000);
      scoresQuery = scoresQuery.where("createdAt", ">=", weekAgo);
    }

    const snapshot = await scoresQuery
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();

    const scores = [];
    snapshot.forEach(doc => {
      scores.push({ id: doc.id, ...doc.data() });
    });
    res.json(await attachCurrentProfiles(scores));
  } catch (err) {
    error("Leaderboard fetch error:", err);
    res.status(500).json({ error: "fetch_failed" });
  }
});

// Kullanici istatistiklerini oku
app.get("/api/stats/:uid", async (req, res) => {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) return res.status(401).json({ error: "no_token" });
    const decoded = await admin.auth().verifyIdToken(token);
    if (decoded.uid !== req.params.uid) return res.status(403).json({ error: "forbidden" });
    const doc = await db.collection("userStats").doc(req.params.uid).get();
    if (!doc.exists) return res.json({});
    res.json({ id: doc.id, ...doc.data() });
  } catch (err) {
    error("Stats fetch error:", err);
    res.status(500).json({ error: "fetch_failed" });
  }
});

// Oyun gecmisi kaydet (Game History - logged-in users only)
app.post("/api/game-history", express.json(), async (req, res) => {
  const { token, entry } = req.body || {};
  if (!token || !entry) {
    return res.status(400).json({ error: "missing_token_or_entry" });
  }
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    const historyEntry = {
      mode: entry.mode || "unknown",
      score: entry.score ?? null,
      result: entry.result || null,
      opponent: entry.opponent || null,
      createdAt: Timestamp.now()
    };
    await db.collection("gameHistory").doc(decoded.uid).collection("games").add(historyEntry);
    res.json({ success: true });
  } catch (err) {
    error("Game history save error:", err);
    res.status(401).json({ error: "auth_failed" });
  }
});

// Oyun gecmisini oku (Game History - logged-in users only)
app.get("/api/game-history/:uid", async (req, res) => {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) return res.status(401).json({ error: "no_token" });
    const decoded = await admin.auth().verifyIdToken(token);
    if (decoded.uid !== req.params.uid) return res.status(403).json({ error: "forbidden" });
    const snapshot = await db.collection("gameHistory").doc(req.params.uid)
      .collection("games").orderBy("createdAt", "desc").limit(50).get();
    const games = [];
    snapshot.forEach((doc) => {
      const data = doc.data();
      games.push({
        id: doc.id,
        mode: data.mode,
        score: data.score,
        result: data.result,
        opponent: data.opponent,
        date: data.createdAt ? data.createdAt.toDate().toISOString() : null
      });
    });
    res.json(games);
  } catch (err) {
    error("Game history fetch error:", err);
    res.status(500).json({ error: "fetch_failed" });
  }
});


// ==========================================
// PAYLAŞIM ENDPOINT'LERİ
// ==========================================

// PUBLIC_URL ve FRONTEND_URL Render dashboard'unda ortam degiskeni olarak ayarlaniyor.

// ==========================================
// CHALLENGE ENDPOINT'LERI
// ==========================================

// Challenge skoru gonder
app.post("/api/challenges/:type/submit", express.json(), async (req, res) => {
  const { type } = req.params;
  const { token, score } = req.body || {};

  if (!["daily", "weekly"].includes(type)) {
    return res.status(400).json({ error: "invalid_type" });
  }
  if (!token || score === undefined || score === null) {
    return res.status(400).json({ error: "missing_token_or_score" });
  }

  try {
    const { decoded, username, photoURL } = await getVerifiedUser(token);

    // Challenge ID: daily -> YYYY-MM-DD, weekly -> YYYY-WNN (ISO week)
    const now = new Date();
    const isoWeek = getIsoWeek(now);
    const challengeId = type === "daily"
      ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
      : `${isoWeek.year}-W${String(isoWeek.week).padStart(2, "0")}`;

    const subRef = db.collection("challenges").doc(challengeId).collection("submissions").doc(decoded.uid);
    const existing = await subRef.get();
    if (existing.exists) {
      const prev = existing.data();
      // Daha once gonderilmis: sadece yeni skor daha iyiyse guncelle (server-authoritative dedupe)
      if (typeof score === "number" && score > (typeof prev.score === "number" ? prev.score : 0)) {
        await subRef.update({ score, submittedAt: Timestamp.now() });
      }
      return res.json({ success: true, alreadySubmitted: true });
    }

    await subRef.set({
      userId: decoded.uid,
      username,
      photoURL,
      score,
      submittedAt: Timestamp.now()
    });

    await syncUserProfile(decoded.uid, username, photoURL);

    info(`Challenge ${type} score saved — ${username}: ${score}`);
    res.json({ success: true });
  } catch (err) {
    error("Challenge submit error:", err);
    res.status(401).json({ error: "auth_failed" });
  }
});

// Challenge liderlik tablosu
app.get("/api/challenges/:type/leaderboard", async (req, res) => {
  const { type } = req.params;
  if (!["daily", "weekly"].includes(type)) {
    return res.status(400).json({ error: "invalid_type" });
  }

  try {
    const now = new Date();
    const iso = getIsoWeek(now);
    const challengeId = type === "daily"
      ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
      : `${iso.year}-W${String(iso.week).padStart(2, "0")}`;

    const snapshot = await db.collection("challenges")
      .doc(challengeId)
      .collection("submissions")
      .orderBy("score", "desc")
      .limit(50)
      .get();

    const scores = [];
    snapshot.forEach(doc => {
      scores.push({ id: doc.id, ...doc.data() });
    });
    res.json(await attachCurrentProfiles(scores));
  } catch (err) {
    error("Challenge leaderboard fetch error:", err);
    res.status(500).json({ error: "fetch_failed" });
  }
});

// Data version endpoint for client freshness check
app.get("/api/data-version", (req, res) => {
  try {
    const playersStat = fs.statSync(playersDataPath);
    const teamsStat = fs.statSync(teamsPath);
    const lastModified = Math.max(playersStat.mtimeMs, teamsStat.mtimeMs);
    res.json({
      version: new Date(lastModified).toISOString(),
      playersCount: playersData.length,
      teamsCount: teamsData.length
    });
  } catch (err) {
    res.status(500).json({ error: "data_not_found" });
  }
});

// ==========================================
// GDPR-COMPLIANT TRAFFIC TRACKING
// No IP addresses, cookies, or fingerprints are ever read or stored.
// The client calls this AT MOST once per browser session, gated by a
// sessionStorage flag (cleared the moment the tab/browser closes), purely
// to bump an aggregate daily counter. Nothing identifying is sent or kept.
// ==========================================
function getTodayDateId() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const ALLOWED_SOURCES = ["tiktok", "instagram", "twitter", "facebook", "youtube", "google", "direct", "other"];
function normalizeSource(raw) {
  const s = String(raw || "").toLowerCase().trim();
  return ALLOWED_SOURCES.includes(s) ? s : "other";
}

// event name -> Firestore dot-path field it increments
const ALLOWED_ENGAGEMENT_EVENTS = {
  game_start_time_rush: "gameModes.time_rush",
  game_start_one_vs_one: "gameModes.one_vs_one",
  game_start_challenges: "gameModes.challenges",
  conversion_guest_to_registered: "conversions"
};

app.post("/api/track-visit", express.json(), async (req, res) => {
  try {
    const dateId = getTodayDateId();
    const hour = new Date().getHours(); // server clock only - not client-trustable
    const source = normalizeSource(req.body?.source);

    await db.collection("daily_analytics").doc(dateId).set({
      date: dateId,
      visits: FieldValue.increment(1),
      [`hourly.${hour}`]: FieldValue.increment(1),
      [`referrals.${source}`]: FieldValue.increment(1)
    }, { merge: true });
    res.json({ success: true });
  } catch (err) {
    error("Visit tracking error:", err.message);
    res.status(500).json({ error: "tracking_failed" });
  }
});

// ==========================================
// GDPR-COMPLIANT ENGAGEMENT TRACKING
// Only whitelisted event names are accepted (see ALLOWED_ENGAGEMENT_EVENTS),
// so the client can never write an arbitrary Firestore field.
// ==========================================
app.post("/api/track-event", express.json(), async (req, res) => {
  try {
    const fieldPath = ALLOWED_ENGAGEMENT_EVENTS[req.body?.event];
    if (!fieldPath) return res.status(400).json({ error: "invalid_event" });

    const dateId = getTodayDateId();
    await db.collection("daily_analytics").doc(dateId).set({
      date: dateId,
      [fieldPath]: FieldValue.increment(1)
    }, { merge: true });
    res.json({ success: true });
  } catch (err) {
    error("Event tracking error:", err.message);
    res.status(500).json({ error: "tracking_failed" });
  }
});

// ==========================================
// ADMIN ANALYTICS DASHBOARD (isAdmin-only)
// ==========================================
// Cheap, Firestore-free endpoint for the pulsing "Active Connections" KPI.
// Safe to poll every few seconds without touching your Spark plan's read quota.
app.get("/api/admin/live", (req, res) => {
  res.json({ activeUsers: io.engine.clientsCount });
});

app.get("/api/admin/analytics", async (req, res) => {
  try {
    const activeUsers = io.engine.clientsCount;
    const todayId = getTodayDateId();

    const requestedDate = String(req.query.date || "");
    const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate);
    const dateId = isValidDate ? requestedDate : todayId;

    const snapshot = await db.collection("daily_analytics")
      .orderBy("date", "desc")
      .limit(14)
      .get();

    const historicalVisits = snapshot.docs
      .map((doc) => ({ date: doc.id, visits: doc.data().visits || 0 }))
      .reverse(); // oldest -> newest, easier to chart left-to-right

    // If the requested day is within the last 14 (the common case), reuse
    // that batch instead of an extra read. Otherwise fetch just that one
    // document by id - a single, cheap read, safe on the free Spark plan.
    let dayData;
    const cachedDoc = snapshot.docs.find((doc) => doc.id === dateId);
    if (cachedDoc) {
      dayData = cachedDoc.data();
    } else {
      const dayDoc = await db.collection("daily_analytics").doc(dateId).get();
      dayData = dayDoc.exists ? dayDoc.data() : {};
    }

    const hourlyMap = dayData.hourly || {};
    const hourlyDistribution = Array.from({ length: 24 }, (_, h) => hourlyMap[h] ?? hourlyMap[String(h)] ?? 0);

    const referrals = {
      tiktok: 0, instagram: 0, twitter: 0, facebook: 0, youtube: 0, google: 0, direct: 0, other: 0,
      ...(dayData.referrals || {})
    };

    const gameModes = {
      time_rush: dayData.gameModes?.time_rush || 0,
      one_vs_one: dayData.gameModes?.one_vs_one || 0,
      challenges: dayData.gameModes?.challenges || 0
    };

    const conversions = dayData.conversions || 0;
    const dayVisits = dayData.visits || 0;
    const conversionRate = dayVisits > 0 ? Number(((conversions / dayVisits) * 100).toFixed(1)) : 0;

    const usersCountSnap = await db.collection("users").count().get();
    const totalRegisteredUsers = usersCountSnap.data().count;

    res.json({
      selectedDate: dateId,
      activeUsers,
      historicalVisits,
      hourlyDistribution,
      referrals,
      gameModes,
      conversions,
      conversionRate,
      totalRegisteredUsers
    });
  } catch (err) {
    error("Admin analytics fetch error:", err.message);
    res.status(500).json({ error: "fetch_failed" });
  }
});

app.post("/api/share", (req, res) => {
  const { scoreValue, champion, scoreLabel, taunt } = req.body || {};
  if (scoreValue === undefined || scoreValue === null || String(scoreValue).trim() === "") {
    return res.status(400).json({ error: "invalid_score_value" });
  }

  const id = crypto.randomUUID();
  sharesCache[id] = {
    scoreValue: String(scoreValue).slice(0, 20),
    champion: (champion || "STREAK").toString().slice(0, 40),
    scoreLabel: (scoreLabel || "CORRECT IN A ROW").toString().slice(0, 60),
    taunt: (taunt || "").toString().slice(0, 140),
    createdAt: Date.now()
  };
  saveShares(sharesCache);

  const baseUrl = process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`;
  res.json({ id, url: `${baseUrl}/share/${id}` });
});

app.get("/share/:id/image.png", async (req, res) => {
  const record = sharesCache[req.params.id];
  if (!record) return res.status(404).end();

  const svg = `
<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#161a22"/>
      <stop offset="100%" stop-color="#0a0c10"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" />
  <rect x="20" y="20" width="1160" height="590" rx="24" fill="none" stroke="#e8590c" stroke-opacity="0.4" stroke-width="3"/>
  <text x="600" y="150" font-size="32" font-weight="800" fill="#9a9fab" text-anchor="middle" font-family="Segoe UI, sans-serif" letter-spacing="4">NBA CONNECT</text>
  <text x="600" y="220" font-size="28" font-weight="800" fill="#e8590c" text-anchor="middle" font-family="Segoe UI, sans-serif" letter-spacing="6">${escapeXml(record.champion)}</text>
  <text x="600" y="380" font-size="150" font-weight="800" fill="#f2f3f5" text-anchor="middle" font-family="Segoe UI, sans-serif">${escapeXml(record.scoreValue)}</text>
  <text x="600" y="440" font-size="26" font-weight="700" fill="#9a9fab" text-anchor="middle" font-family="Segoe UI, sans-serif" letter-spacing="3">${escapeXml(record.scoreLabel)}</text>
  <text x="600" y="520" font-size="28" font-weight="700" fill="#ff7b1f" text-anchor="middle" font-family="Segoe UI, sans-serif">${escapeXml(record.taunt || "")}</text>
</svg>`;

  try {
    const buffer = await sharp(Buffer.from(svg)).png().toBuffer();
    res.set("Content-Type", "image/png");
    res.set("Cache-Control", "public, max-age=86400");
    res.send(buffer);
  } catch (err) {
    error("OG image generation failed:", err);
    res.status(500).end();
  }
});

app.get("/share/:id", (req, res) => {
  const record = sharesCache[req.params.id];
  const baseUrl = process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`;
  const frontendUrl = process.env.FRONTEND_URL || "https://www.hoopknowledge.com";

  if (!record) return res.redirect(frontendUrl);

// Guvenlik: bu degerler kullanicidan geliyor (/api/share, kimlik dogrulamasiz).
  // HTML'e basilmadan once MUTLAKA escape edilmeli (stored XSS).
  const title = escapeXml(`${record.scoreValue} ${record.champion} — NBA Connect 🏀`);
  const description = escapeXml(record.taunt || "Can you beat this?");
  const imageUrl = escapeXml(`${baseUrl}/share/${req.params.id}/image.png`);
  const safeFrontendUrl = escapeXml(frontendUrl);

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${imageUrl}">
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${imageUrl}">
  <meta http-equiv="refresh" content="0; url=${safeFrontendUrl}">
  <style>
    body { background:#0f1115; color:#f2f3f5; font-family: system-ui, sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; text-align:center; }
    a { color:#e8590c; }
  </style>
</head>
<body>
  <div>
    <img src="${imageUrl}" alt="${title}" style="max-width:360px;width:100%;border-radius:14px;">
    <p>${description}</p>
    <p><a href="${safeFrontendUrl}">NBA Bağlantı'yı oyna →</a></p>
  </div>
</body>
</html>`);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => info(`Server listening on port ${PORT}`));
