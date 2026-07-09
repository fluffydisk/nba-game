// ==========================================
// GLOBAL DEĞİŞKENLER & DOM REFERANSLARI
// ==========================================
let teamsData = [];
let playersData = [];
const LOGO_BASE_URL = "https://cdn.nba.com/logos/nba";

const screens = document.querySelectorAll(".screen");
const teamALogo = document.getElementById("team-a-logo");
const teamAName = document.getElementById("team-a-name");
const teamBLogo = document.getElementById("team-b-logo");
const teamBName = document.getElementById("team-b-name");

const playerInput = document.getElementById("player-input");
const suggestionsList = document.getElementById("suggestions-list");

// Geri bildirim mesajları
const startFeedback = document.getElementById("start-feedback");
const joinFeedbackMessage = document.getElementById("join-feedback-message");
const gameFeedbackMessage = document.getElementById("game-feedback-message");

// Lobi Butonları
const quickPlayBtn = document.getElementById("quick-play-btn");
const openLobbyHubBtn = document.getElementById("open-lobby-hub-btn");
const tabJoinRoom = document.getElementById("tab-join-room");
const tabCreateRoom = document.getElementById("tab-create-room");
const joinRoomPanel = document.getElementById("join-room-panel");
const createRoomPanel = document.getElementById("create-room-panel");
const confirmCreateRoomBtn = document.getElementById("confirm-create-room-btn");
const confirmJoinRoomBtn = document.getElementById("confirm-join-room-btn");
const restartBtn = document.getElementById("restart-btn");

// Lobi Inputları
const roomPrivateCheckbox = document.getElementById("room-private-checkbox");
const roomPasswordInput = document.getElementById("room-password-input");
const publicRoomsList = document.getElementById("public-rooms-list");

// ==========================================
// YENİ EKRAN REFERANSLARI & MODAL YÖNETİMİ
// ==========================================
const cancelLobbyBtn = document.getElementById("cancel-lobby-btn");
const lobbyWaitingName = document.getElementById("lobby-waiting-name");
const lobbyWaitingCode = document.getElementById("lobby-waiting-code");
const skipTeamBtn = document.getElementById("skip-team-btn");

const offlinePlayBtn = document.getElementById("offline-play-btn");
const roomSeriesLengthSelect = document.getElementById("room-series-length");
const lobbyPlayerCount = document.getElementById("lobby-player-count");
const scoreContainer = document.querySelector(".score");
const gameScreen = document.getElementById("game-screen");
const onlineSeriesTracker = document.getElementById("online-series-tracker");
let currentWinTarget = 4;

function renderSeriesTracker(myWins, oppWins, winTarget) {
  const buildDots = (wins, filledClass) => {
    let html = "";
    for (let i = 0; i < winTarget; i++) {
      html += `<span class="series-dot ${i < wins ? filledClass : ""}"></span>`;
    }
    return html;
  };
  if (!onlineSeriesTracker) return;
  onlineSeriesTracker.innerHTML =
    `<div class="series-finals-score">${myWins} - ${oppWins}</div>` +
    `<div class="series-finals-dots">` +
      `<span class="series-group">${buildDots(myWins, "series-dot-mine")}</span>` +
      `<span class="series-vs">VS</span>` +
      `<span class="series-group">${buildDots(oppWins, "series-dot-opp")}</span>` +
    `</div>`;
}

function updateSeriesTracker(scores) {
  const myScore = scores[socket.id] || 0;
  const opponentId = Object.keys(scores).find((id) => id !== socket.id);
  const oppScore = opponentId ? scores[opponentId] : 0;
  renderSeriesTracker(myScore, oppScore, currentWinTarget);
}

function setHudForMode(mode) {
  const isOnline = mode === "online";
  gameScreen.classList.toggle("mode-online", isOnline);
  gameScreen.classList.toggle("mode-offline", !isOnline);
  if (onlineSeriesTracker) {
    onlineSeriesTracker.classList.toggle("active", isOnline);
  }
}

// ==========================================
// TAHMİN BUBBLE'LARI (kim ne tahmin etti / hakkı bitti bildirimi)
// ==========================================
const guessBubbleTrack = document.getElementById("guess-bubble-track");
const recentGuessBubbleAt = new Map();
let recentSkipBubbleMineAt = 0;
let recentSkipBubbleOpponentAt = 0;

function normalizeBubbleKeyName(name) {
  return String(name || "").trim().toLowerCase();
}

function showGuessBubbleOnce(playerId, playerName) {
  if (!playerName) return;
  const key = `${playerId || "unknown"}:${normalizeBubbleKeyName(playerName)}`;
  const now = Date.now();
  const lastAt = recentGuessBubbleAt.get(key) || 0;
  if (now - lastAt < 1500) return;
  recentGuessBubbleAt.set(key, now);

  const iGuessed = playerId === socket.id;
  showGuessBubble(
    iGuessed
      ? t("game.bubbleYourGuessed", { name: playerName })
      : t("game.bubbleOpponentGuessed", { name: playerName }),
    iGuessed ? "mine" : "default"
  );
}

function showSkipBubbleOnce(isMine) {
  const now = Date.now();
  const lastAt = isMine ? recentSkipBubbleMineAt : recentSkipBubbleOpponentAt;
  if (now - lastAt < 1200) return;
  if (isMine) recentSkipBubbleMineAt = now;
  else recentSkipBubbleOpponentAt = now;

  showGuessBubble(
    isMine ? t("game.bubbleYourSkipRequest") : t("game.bubbleOpponentSkipRequest"),
    isMine ? "mine" : "default"
  );
}

function showGuessBubble(text, variant = "default") {
  if (!guessBubbleTrack) return;
  const bubble = document.createElement("div");
  bubble.className = "guess-bubble" + (variant === "mine" ? " guess-bubble-mine" : "") + (variant === "warning" ? " guess-bubble-warning" : "");
  bubble.textContent = text;
  guessBubbleTrack.appendChild(bubble);
  bubble.addEventListener("animationend", () => bubble.remove());
}
const startLobbyMatchBtn = document.getElementById("start-lobby-match-btn");

const homeLogo = document.getElementById("home-logo");
const matchmakingOverlay = document.getElementById("matchmaking-overlay");

function showMatchmakingOverlay() {
  matchmakingOverlay.classList.add("active");
}

function hideMatchmakingOverlay() {
  matchmakingOverlay.classList.remove("active");
}

matchmakingOverlay.addEventListener("click", (e) => {
  // Tıklamanın modal kartın dışındaki karanlık alana yapıldığından emin olun
  if (e.target === matchmakingOverlay) {
    socket.emit("cancelFindMatch");
    hideMatchmakingOverlay();
  }
});

let gameMode = "online"; // "online" | "offline"
let isCurrentHost = false;
let offlineTeamA = null, offlineTeamB = null;
let offlineStreak = 0;

// Online mod: doğru bilinen oyuncuların geçmişi (oyun bitiş ekranında gösterilecek)
let onlineGuessHistory = [];
let onlineMatchResult = null;

// Paylaşım ekranı: o an hangi çeviri key/değişkenlerinin kullanılacağı
let currentShareTextKey = "share.text";
let currentShareTextVars = {};

const OFFLINE_SWAP_COUNT = 2;
let offlineSwapsLeft = OFFLINE_SWAP_COUNT;

const scoreLabel = document.getElementById("score-label");
const gameoverTitle = document.getElementById("gameover-title");
const shareRunBtn = document.getElementById("share-run-btn");
const shareOverlay = document.getElementById("share-overlay");
const shareCardScore = document.getElementById("share-card-score");
const shareCardTaunt = document.getElementById("share-card-taunt");
const shareCardChampion = document.getElementById("share-card-champion");
const shareCardLabel = document.getElementById("share-card-label");
const copyShareTextBtn = document.getElementById("copy-share-text-btn");
const copyConfirmMsg = document.getElementById("copy-confirm-msg");

// Online oyun bitiş ekranı referansları
const onlineGameoverTitle = document.getElementById("online-gameover-title");
const onlineFinalSeries = document.getElementById("online-final-series");
const myGuessHistoryList = document.getElementById("my-guess-history");
const opponentGuessHistoryList = document.getElementById("opponent-guess-history");
const onlineShareRunBtn = document.getElementById("online-share-run-btn");
const onlineRestartBtn = document.getElementById("online-restart-btn");

function getRandomTaunt() {
  const taunts = i18nGetTaunts();
  return taunts[Math.floor(Math.random() * taunts.length)];
}

function pickRandomTeam(excludeId) {
  if (!teamsData || teamsData.length === 0) return null;
  if (teamsData.length === 1) return teamsData[0];
  let team;
  do {
    team = teamsData[Math.floor(Math.random() * teamsData.length)];
  } while (team.id === excludeId);
  return team;
}

function setTeamCardContent(logoEl, nameEl, team) {
  logoEl.src = `${LOGO_BASE_URL}/${team.id}/global/L/logo.svg`;
  nameEl.textContent = team.name;
}

function triggerRollFrame(card) {
  card.classList.remove("team-card-rolling");
  void card.offsetWidth;
  card.classList.add("team-card-rolling");
}

function buildTeamReelItem(team) {
  const item = document.createElement("div");
  item.className = "team-reel-item";

  const img = document.createElement("img");
  img.className = "team-logo";
  img.src = `${LOGO_BASE_URL}/${team.id}/global/L/logo.svg`;
  img.alt = team.name;

  const name = document.createElement("span");
  name.className = "team-name";
  name.textContent = team.name;

  item.appendChild(img);
  item.appendChild(name);
  return item;
}

// Tek bir kartı gerçek bir "rulet bobini" gibi yukarıdan aşağıya kaydırarak döndürür
function spinReel(card, logoEl, nameEl, finalTeam, { itemCount, duration, startDelay }, onDone) {
  setTimeout(() => {
    const randomTeams = [];
    for (let i = 0; i < itemCount - 1; i++) {
      randomTeams.push(pickRandomTeam(finalTeam.id));
    }
    randomTeams.push(finalTeam);

    // Şeritte üstte final takım, altta ilk gösterilecek takım olacak şekilde ters sırala.
    // Şerit aşağı kaydıkça (translateY 0'a yaklaştıkça) her takım üstten girip alttan çıkar,
    // en son final takım üstte "kilitlenir" -> gerçek yukarıdan-aşağıya rulet hissi.
    const topToBottom = randomTeams.slice().reverse();

    const reelWindow = document.createElement("div");
    reelWindow.className = "team-reel-window";
    const strip = document.createElement("div");
    strip.className = "team-reel-strip team-reel-strip-spinning";
    topToBottom.forEach((team) => strip.appendChild(buildTeamReelItem(team)));
    reelWindow.appendChild(strip);

    card.insertBefore(reelWindow, logoEl);
    logoEl.style.display = "none";
    nameEl.style.display = "none";

    const itemHeight = strip.firstChild.offsetHeight;
    reelWindow.style.height = `${itemHeight}px`;

    const startOffset = itemHeight * (topToBottom.length - 1);
    strip.style.transform = `translateY(-${startOffset}px)`;
    void strip.offsetHeight; // reflow

    strip.style.transition = `transform ${duration}ms cubic-bezier(0.13, 0.74, 0.22, 1)`;
    requestAnimationFrame(() => {
      strip.style.transform = "translateY(0px)";
    });

    // Son aşamada bulanıklığı kaldırarak yavaşlama/duruş hissini belirginleştir
    setTimeout(() => strip.classList.remove("team-reel-strip-spinning"), Math.max(duration - 260, 0));

    setTimeout(() => {
      reelWindow.remove();
      logoEl.style.display = "";
      nameEl.style.display = "";
      setTeamCardContent(logoEl, nameEl, finalTeam);
      card.classList.add("team-card-landed");
      setTimeout(() => card.classList.remove("team-card-landed"), 350);
      if (onDone) onDone();
    }, duration + 60);
  }, startDelay);
}

function playTeamRouletteAnimation(finalTeamA, finalTeamB, onComplete) {
  const teamACard = teamALogo.parentElement;
  const teamBCard = teamBLogo.parentElement;
  const vsBadge = document.querySelector(".vs-badge");

  teamACard.classList.remove("team-card-landed");
  teamBCard.classList.remove("team-card-landed");
  if (vsBadge) vsBadge.classList.add("vs-badge-pulsing");

  // B, A başladıktan hemen (220ms) sonra başlar -> "biri geçerken diğeri hemen arkasından gelir" hissi
  let finishedReels = 0;
  const handleReelDone = () => {
    finishedReels++;
    if (finishedReels === 2) {
      if (vsBadge) vsBadge.classList.remove("vs-badge-pulsing");
      if (onComplete) setTimeout(onComplete, 100);
    }
  };

  spinReel(teamACard, teamALogo, teamAName, finalTeamA, { itemCount: 14, duration: 1000, startDelay: 0 }, handleReelDone);
  spinReel(teamBCard, teamBLogo, teamBName, finalTeamB, { itemCount: 14, duration: 1000, startDelay: 220 }, handleReelDone);
}

// ==========================================
// ONLINE MOD - SOCKET.IO BAĞLANTISI
// ==========================================
const SERVER_URL = "https://nba-game-backend-u3a6.onrender.com"; // Deploy edince sunucu adresinle değiştir
const socket = io(SERVER_URL); 

socket.on("waitingForOpponent", () => {
  showMatchmakingOverlay();
});

socket.on("matchFound", ({ winTarget } = {}) => {
  hideMatchmakingOverlay();
  gameMode = "online";
  setHudForMode("online");
  currentWinTarget = winTarget || 4;
  onlineGuessHistory = [];
  onlineMatchResult = null;
  scoreContainer.style.display = "none";
  renderSeriesTracker(0, 0, currentWinTarget);
  skipTeamBtn.textContent = t("game.skipTeamBtn");
  changeScreen("game-screen");
  gameFeedbackMessage.textContent = t("game.opponentFoundPreparing");
  gameFeedbackMessage.className = "feedback-message";
});

socket.on("newRound", ({ teamA, teamB }) => {
  playerInput.value = "";
  playerInput.disabled = true;

  // skip butonunu sıfırla
  skipTeamBtn.textContent = t("game.skipTeamBtn");
  skipTeamBtn.disabled = false;

  playTeamRouletteAnimation(teamA, teamB);
});

socket.on("countdownTick", (count) => {
  gameFeedbackMessage.textContent = t("game.startingIn", { count });
  gameFeedbackMessage.className = "feedback-message";
});

socket.on("countdownDone", () => {
  gameFeedbackMessage.textContent = t("game.goType");
  playerInput.disabled = false;
  playerInput.focus();
});

socket.on("roundResult", ({ winnerId, scores, playerName, teamA, teamB }) => {
  const iWon = winnerId === socket.id;
  gameFeedbackMessage.textContent = iWon ? t("game.youWon") : t("game.opponentWon");
  gameFeedbackMessage.className = iWon ? "feedback-message correct" : "feedback-message wrong";
  playerInput.disabled = true;
  playerInput.value = "";
  suggestionsList.classList.remove("active");
  updateSeriesTracker(scores);

  if (playerName) {
    onlineGuessHistory.push({ playerId: winnerId, playerName, teamAName: teamA.name, teamBName: teamB.name });
    // Fallback: Eski backend'lerde guessSubmitted yoksa doğru tahminde yine bubble göster.
    showGuessBubbleOnce(winnerId, playerName);
  }
});

socket.on("seriesOver", ({ winnerId, scores, playerName, teamA, teamB }) => {
  const iWon = winnerId === socket.id;
  updateSeriesTracker(scores);
  gameFeedbackMessage.textContent = iWon ? t("game.seriesWon") : t("game.seriesLost");
  gameFeedbackMessage.className = iWon ? "feedback-message correct" : "feedback-message wrong";
  playerInput.disabled = true;
  suggestionsList.classList.remove("active");

  if (playerName) {
    onlineGuessHistory.push({ playerId: winnerId, playerName, teamAName: teamA.name, teamBName: teamB.name });
    // Fallback: Eski backend'lerde guessSubmitted yoksa doğru tahminde yine bubble göster.
    showGuessBubbleOnce(winnerId, playerName);
  }

  setTimeout(() => showOnlineGameoverScreen(iWon, scores), 1800);
});

socket.on("guessSubmitted", ({ playerId, playerName } = {}) => {
  showGuessBubbleOnce(playerId, playerName);
});

socket.on("wrongAnswer", ({ attemptsLeft } = {}) => {
  gameFeedbackMessage.textContent = attemptsLeft > 0
    ? t("game.wrongAnswerAttempts", { left: attemptsLeft })
    : t("game.wrongAnswer");
  gameFeedbackMessage.className = "feedback-message wrong";
});

socket.on("outOfGuesses", () => {
  playerInput.disabled = true;
  playerInput.value = "";
  suggestionsList.classList.remove("active");
  gameFeedbackMessage.textContent = t("game.outOfGuessesMessage");
  gameFeedbackMessage.className = "feedback-message wrong";
  showGuessBubble(t("game.bubbleYourNoGuesses"), "warning");
});

socket.on("opponentOutOfGuesses", () => {
  showGuessBubble(t("game.bubbleOpponentNoGuesses"), "warning");
});

socket.on("roundSkipped", ({ scores }) => {
  updateSeriesTracker(scores);
  gameFeedbackMessage.textContent = t("game.roundSkippedMessage");
  gameFeedbackMessage.className = "feedback-message";
  playerInput.disabled = true;
  playerInput.value = "";
  suggestionsList.classList.remove("active");
});

socket.on("opponentDisconnected", () => {
  gameFeedbackMessage.textContent = t("game.opponentFled");
  gameFeedbackMessage.className = "feedback-message wrong";
  setTimeout(() => changeScreen("start-screen"), 3000);
});

// ==========================================
// RAKİP ARAMA İPTALİ (menüden çıkınca)
// ==========================================
function clearStartFeedback() {
  startFeedback.textContent = "";
  startFeedback.className = "feedback-message";
}

openLobbyHubBtn.addEventListener("click", () => {
  socket.emit("cancelFindMatch");
  hideMatchmakingOverlay();
  clearStartFeedback();
  joinFeedbackMessage.textContent = "";
  tabJoinRoom.classList.add("active");
  tabCreateRoom.classList.remove("active");
  joinRoomPanel.classList.add("active");
  createRoomPanel.classList.remove("active");
  changeScreen("lobby-hub-screen");
  socket.emit("listPublicRooms");
});

tabJoinRoom.addEventListener("click", () => {
  tabJoinRoom.classList.add("active");
  tabCreateRoom.classList.remove("active");
  joinRoomPanel.classList.add("active");
  createRoomPanel.classList.remove("active");
});

tabCreateRoom.addEventListener("click", () => {
  tabCreateRoom.classList.add("active");
  tabJoinRoom.classList.remove("active");
  createRoomPanel.classList.add("active");
  joinRoomPanel.classList.remove("active");
});

// ==========================================
// ODA (LOBBY) YÖNETİMİ 
// ==========================================

quickPlayBtn.addEventListener("click", () => {
  socket.emit("findMatch");
});

restartBtn.addEventListener("click", () => {
  shareOverlay.classList.remove("active");

  if (gameMode === "offline") {
    offlineStreak = 0;
    offlineSwapsLeft = OFFLINE_SWAP_COUNT;
    document.getElementById("score-display").textContent = offlineStreak;
    
    skipTeamBtn.textContent = t("game.swapTeamsBtn", { count: offlineSwapsLeft });
    startOfflineRound();
    changeScreen("game-screen");
  } else {
    changeScreen("start-screen");
  }
});

// Şifre alanını gizle/göster
roomPrivateCheckbox.addEventListener("change", () => {
  roomPasswordInput.style.display = roomPrivateCheckbox.checked ? "block" : "none";
});

// Oda Kurma İsteği
confirmCreateRoomBtn.addEventListener("click", () => {
  socket.emit("createRoom", {
    name: document.getElementById("room-name-input").value,
    password: roomPasswordInput.value,
    isPrivate: roomPrivateCheckbox.checked,
    seriesLength: roomSeriesLengthSelect.value
  });
});

// ==========================================
// LOBİ BEKLEME EKRANI ENTEGRASYONU
// ==========================================
function getDisplayRoomName(name, roomId) {
  return name === roomId ? `${t("lobby.defaultRoomName")} ${roomId}` : name;
}

socket.on("roomCreated", ({ roomId, name }) => {
  isCurrentHost = true;
  lobbyWaitingName.textContent = getDisplayRoomName(name, roomId);
  lobbyWaitingCode.textContent = roomId;
  startLobbyMatchBtn.style.display = "none";
  cancelLobbyBtn.textContent = t("lobby.cancelRoomBtn");
  changeScreen("lobby-waiting-screen");
});

socket.on("joinedRoom", ({ roomId, name }) => {
  isCurrentHost = false;
  lobbyWaitingName.textContent = getDisplayRoomName(name, roomId);
  lobbyWaitingCode.textContent = roomId;
  startLobbyMatchBtn.style.display = "none";
  cancelLobbyBtn.textContent = t("lobby.quitRoomBtn");
  changeScreen("lobby-waiting-screen");
});

socket.on("lobbyPlayersUpdate", ({ count, maxPlayers }) => {
  lobbyPlayerCount.textContent = t("lobby.playersCount", { count, max: maxPlayers });
  if (isCurrentHost) {
    startLobbyMatchBtn.style.display = count >= 2 ? "block" : "none";
  }
});

startLobbyMatchBtn.addEventListener("click", () => {
  socket.emit("startLobbyMatch");
});

cancelLobbyBtn.addEventListener("click", () => {
  socket.emit("cancelRoom");
  isCurrentHost = false;
  changeScreen("start-screen");
});

socket.on("lobbyClosedByHost", () => {
  alert(t("lobby.hostClosedAlert"));
  changeScreen("start-screen");
});

// Oda Katılma İsteği
confirmJoinRoomBtn.addEventListener("click", () => {
  const roomId = document.getElementById("join-room-code-input").value.trim();
  const password = document.getElementById("join-room-password-input").value;
  if (!roomId) return;
  socket.emit("joinRoom", { roomId, password });
});

socket.on("joinError", (errorCode) => {
  joinFeedbackMessage.textContent = t(`errors.${errorCode}`);
  joinFeedbackMessage.className = "feedback-message wrong";
});

// Public Oda Listesini Ekrana Bas
socket.on("publicRoomsList", (roomsList) => {
  publicRoomsList.innerHTML = "";

  if (roomsList.length === 0) {
    const li = document.createElement("li");
    li.textContent = t("lobby.noOpenRooms");
    li.style.cursor = "default";
    publicRoomsList.appendChild(li);
    return;
  }

  roomsList.forEach((room) => {
    const li = document.createElement("li");
    li.textContent = t("lobby.roomListItem", { name: getDisplayRoomName(room.name, room.id), count: room.playerCount, max: room.maxPlayers, code: room.id });
    li.addEventListener("click", () => {
      socket.emit("joinRoom", { roomId: room.id, password: "" });
    });
    publicRoomsList.appendChild(li);
  });
});

// ==========================================
// TAKIMI ATLA (OYLAMA)
// ==========================================
skipTeamBtn.addEventListener("click", () => {
  if (gameMode === "offline") {
    if (offlineSwapsLeft <= 0) return;
    offlineSwapsLeft--;
    
    skipTeamBtn.textContent = t("game.swapTeamsBtn", { count: offlineSwapsLeft });
    startOfflineRound();
  } else {
    showSkipBubbleOnce(true);
    socket.emit("voteSkip");
    skipTeamBtn.textContent = t("game.skipWaitingOpponent");
    skipTeamBtn.disabled = true;
  }
});

socket.on("skipRequested", () => {
  // Fallback: Eski backend'lerde skipVoteActivity yoksa yine rakip isteğini bubble olarak göster.
  showSkipBubbleOnce(false);
  skipTeamBtn.textContent = t("game.skipRequested");
  skipTeamBtn.disabled = false;
});

socket.on("skipVoteActivity", ({ playerId } = {}) => {
  showSkipBubbleOnce(playerId === socket.id);
});

socket.on("skipVoteRegistered", () => {
  skipTeamBtn.textContent = t("game.skipWaitingOpponent");
  skipTeamBtn.disabled = true;
});

// ==========================================
// LOGO (HOME / MAÇI TERK ET) TIKLAMA MANTIĞI
// ==========================================
homeLogo.addEventListener("click", () => {
  const activeScreen = document.querySelector(".screen.active")?.id;

  if (activeScreen === "game-screen" && gameMode === "online") {
    const confirmed = confirm(t("game.leaveConfirm"));
    if (!confirmed) return;
    socket.emit("leaveMatch");
  }

  if (activeScreen === "lobby-waiting-screen") {
    socket.emit("cancelRoom");
    isCurrentHost = false;
  }

  if (activeScreen === "lobby-hub-screen") {
    socket.emit("cancelFindMatch");
  }

  changeScreen("start-screen");
});

socket.on("opponentLeft", () => {
  gameFeedbackMessage.textContent = t("game.opponentLeftWon");
  gameFeedbackMessage.className = "feedback-message correct";
  setTimeout(() => changeScreen("start-screen"), 3000);
});

// ==========================================
// ONLINE MOD - OYUN BİTİŞ EKRANI
// ==========================================
function renderGuessHistoryList(listEl, guesses) {
  listEl.innerHTML = "";

  if (guesses.length === 0) {
    const li = document.createElement("li");
    li.textContent = t("onlineGameover.noGuesses");
    li.className = "guess-history-empty";
    listEl.appendChild(li);
    return;
  }

  guesses.forEach((g) => {
    const li = document.createElement("li");
    const playerName = document.createElement("span");
    playerName.className = "guess-history-player";
    playerName.textContent = g.playerName;

    const teamMatchup = document.createElement("span");
    teamMatchup.className = "guess-history-teams";
    teamMatchup.textContent = `${g.teamAName} - ${g.teamBName}`;

    li.appendChild(playerName);
    li.appendChild(teamMatchup);
    listEl.appendChild(li);
  });
}

function refreshOnlineGameoverLocalizedTexts() {
  onlineShareRunBtn.textContent = t("onlineGameover.shareBtn");
  onlineRestartBtn.textContent = t("onlineGameover.backToMenuBtn");
  document.querySelectorAll("#online-gameover-screen [data-i18n]").forEach((el) => {
    el.innerHTML = t(el.getAttribute("data-i18n"));
  });
}

function showOnlineGameoverScreen(iWon, scores) {
  const myScore = scores[socket.id] || 0;
  const opponentId = Object.keys(scores).find((id) => id !== socket.id);
  const oppScore = opponentId ? scores[opponentId] : 0;

  onlineGameoverTitle.textContent = iWon ? t("onlineGameover.titleWon") : t("onlineGameover.titleLost");
  onlineFinalSeries.textContent = `${myScore} - ${oppScore}`;

  const myGuesses = onlineGuessHistory.filter((g) => g.playerId === socket.id);
  const oppGuesses = onlineGuessHistory.filter((g) => g.playerId !== socket.id);

  renderGuessHistoryList(myGuessHistoryList, myGuesses);
  renderGuessHistoryList(opponentGuessHistoryList, oppGuesses);

  onlineMatchResult = { iWon, myScore, oppScore };
  refreshOnlineGameoverLocalizedTexts();
  changeScreen("online-gameover-screen");
}

onlineRestartBtn.addEventListener("click", () => {
  shareOverlay.classList.remove("active");
  changeScreen("start-screen");
});

onlineShareRunBtn.addEventListener("click", async () => {
  if (!onlineMatchResult) return;
  const { iWon, myScore, oppScore } = onlineMatchResult;
  const scoreText = `${myScore} - ${oppScore}`;
  const champion = t("share.matchChampion");
  const scoreLabel = t("share.matchLabel");
  const textKey = iWon ? "share.matchTextWin" : "share.matchTextLose";
  const taunt = t(textKey, { score: scoreText });

  shareCardChampion.textContent = champion;
  shareCardLabel.textContent = scoreLabel;
  shareCardScore.textContent = scoreText;
  shareCardTaunt.textContent = taunt;
  copyConfirmMsg.textContent = "";
  currentShareUrl = null;
  currentShareTextKey = textKey;
  currentShareTextVars = { score: scoreText };
  shareOverlay.classList.add("active");

  currentShareUrl = await createShareLink(scoreText, champion, scoreLabel, taunt);
});

// ==========================================
// ARAMA VE VERİ YÜKLEME 
// ==========================================
async function loadData() {
  try {
    console.log("🔍 Veri yükleme işlemi başlatıldı...");

    const playersRes = await fetch("data/players.json");
    const playersText = await playersRes.text();
    console.log("📄 players.json sunucu yanıt kodu:", playersRes.status);

    const teamsRes = await fetch("data/teams.json");
    const teamsText = await teamsRes.text();
    console.log("📄 teams.json sunucu yanıt kodu:", teamsRes.status);

    try {
      playersData = JSON.parse(playersText);
      console.log("✅ players.json başarıyla yüklendi! Oyuncu sayısı:", playersData.length);
    } catch (err) {
      console.error("❌ HATA: players.json çözümlenemedi! Gelen verinin ilk 100 karakteri şu:");
      console.error(playersText.substring(0, 100));
    }

    try {
      teamsData = JSON.parse(teamsText);
      console.log("✅ teams.json başarıyla yüklendi! Takım sayısı:", teamsData.length);
    } catch (err) {
      console.error("❌ HATA: teams.json çözümlenemedi! Gelen verinin ilk 100 karakteri şu:");
      console.error(teamsText.substring(0, 100));
    }

  } catch (error) {
    console.error("Veri yüklenirken genel bir hata oluştu:", error);
  }
}

function changeScreen(screenId) {
  screens.forEach(s => s.classList.remove("active"));
  const targetScreen = document.getElementById(screenId);
  if (targetScreen) targetScreen.classList.add("active");
}

function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/ı/g, "i").replace(/i̇/g, "i")
    .replace(/ş/g, "s").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function showSuggestions(inputValue) {
  suggestionsList.innerHTML = "";

  if (inputValue.trim().length === 0) {
    suggestionsList.classList.remove("active");
    return;
  }

  const normalizedInput = normalizeText(inputValue);
  const inputWords = normalizedInput.split(/\s+/).filter(word => word.length > 0);

  const matches = playersData.filter((player) => {
    const nameParts = normalizeText(player.name).split(/\s+/);
    return inputWords.every(word => nameParts.some(part => part.startsWith(word)));
  });

  if (matches.length === 0) {
    suggestionsList.classList.remove("active");
    return;
  }

  matches.forEach((player) => {
    const li = document.createElement("li");
    li.textContent = player.name;
    li.addEventListener("click", () => {
      playerInput.value = player.name;
      suggestionsList.classList.remove("active");
      suggestionsList.innerHTML = "";
      if (gameMode === "offline") {
        checkOfflineAnswer(player.name);
      } else {
        showGuessBubbleOnce(socket.id, player.name);
        socket.emit("submitAnswer", { answer: player.name });
      }
    });
    suggestionsList.appendChild(li);
  });

  suggestionsList.classList.add("active");
}

playerInput.addEventListener("input", (e) => showSuggestions(e.target.value));

playerInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault(); 
    
    const firstSuggestion = suggestionsList.querySelector("li");
    if (firstSuggestion) {
      firstSuggestion.click();
    } else if (playerInput.value.trim() !== "") {
      if (gameMode === "offline") {
        checkOfflineAnswer(playerInput.value.trim());
      } else {
        const submittedName = playerInput.value.trim();
        showGuessBubbleOnce(socket.id, submittedName);
        socket.emit("submitAnswer", { answer: submittedName });
      }
      suggestionsList.classList.remove("active");
    }
  }
});

document.addEventListener("click", (e) => {
  if (e.target !== playerInput) {
    suggestionsList.classList.remove("active");
  }
});

// ==========================================
// OFFLINE MOD (TEK KİŞİLİK)
// ==========================================
offlinePlayBtn.addEventListener("click", () => {
  if (!teamsData || teamsData.length < 2) {
    alert(t("game.dataError"));
    return;
  }

  socket.emit("cancelFindMatch");
  hideMatchmakingOverlay();

  gameMode = "offline";
  setHudForMode("offline");
  offlineStreak = 0;
  offlineSwapsLeft = OFFLINE_SWAP_COUNT;
  scoreContainer.style.display = "";
  scoreLabel.textContent = t("game.streakLabel");
  document.getElementById("score-display").textContent = offlineStreak;
  skipTeamBtn.textContent = t("game.swapTeamsBtn", { count: offlineSwapsLeft });
  startOfflineRound();
  changeScreen("game-screen");
});

// ==========================================
// OFFLINE MOD (TEK KİŞİLİK) FONKSİYONLARI
// ==========================================
function startOfflineRound() {
  if (!teamsData || teamsData.length < 2) return;

  const shuffled = [...teamsData].sort(() => 0.5 - Math.random());
  offlineTeamA = shuffled[0];
  offlineTeamB = shuffled[1];

  playerInput.value = "";
  playerInput.disabled = true;
  gameFeedbackMessage.textContent = "";

  playTeamRouletteAnimation(offlineTeamA, offlineTeamB, () => {
    playerInput.disabled = false;
  });
}

function checkOfflineAnswer(name) {
  const normalizedGuess = normalizeText(name);
  const found = playersData.find((p) => normalizeText(p.name) === normalizedGuess);
  const isCorrect = found && found.teams.includes(offlineTeamA.abbr) && found.teams.includes(offlineTeamB.abbr);

  if (isCorrect) {
    offlineStreak++;
    document.getElementById("score-display").textContent = offlineStreak;
    gameFeedbackMessage.textContent = t("game.correct");
    gameFeedbackMessage.className = "feedback-message correct";
    setTimeout(startOfflineRound, 800);
  } else {
    gameFeedbackMessage.textContent = t("game.wrongRunOver");
    gameFeedbackMessage.className = "feedback-message wrong";

    setTimeout(() => {
      gameoverTitle.textContent = offlineStreak === 0 ? t("gameover.titleFirstRound") : t("gameover.titleDefault");
      document.getElementById("final-score-display").textContent = offlineStreak;
      changeScreen("gameover-screen");
    }, 800);
  }
}

// ==========================================
// RUN PAYLAŞIM KARTI
// ==========================================
const shareCardCapture = document.getElementById("share-card-capture");
const downloadShareImageBtn = document.getElementById("download-share-image-btn");
const shareXBtn = document.getElementById("share-x-btn");
const shareFacebookBtn = document.getElementById("share-facebook-btn");
const shareWhatsappBtn = document.getElementById("share-whatsapp-btn");
const shareRedditBtn = document.getElementById("share-reddit-btn");
const copyShareLinkBtn = document.getElementById("copy-share-link-btn");
const closeShareBtn = document.getElementById("close-share-btn");

let currentShareUrl = null;

async function createShareLink(scoreValue, champion, scoreLabel, taunt) {
  try {
    const res = await fetch(`${SERVER_URL}/api/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scoreValue, champion, scoreLabel, taunt })
    });
    if (!res.ok) throw new Error("share_create_failed");
    const data = await res.json();
    return data.url;
  } catch (err) {
    console.error("Paylaşım linki oluşturulamadı:", err);
    return null;
  }
}

function getShareText() {
  const base = t(currentShareTextKey, currentShareTextVars);
  return currentShareUrl ? `${base}\n${currentShareUrl}` : base;
}

shareRunBtn.addEventListener("click", async () => {
  const taunt = getRandomTaunt();
  const champion = t("share.champion");
  const scoreLabel = t("share.label");
  shareCardChampion.textContent = champion;
  shareCardLabel.textContent = scoreLabel;
  shareCardScore.textContent = offlineStreak;
  shareCardTaunt.textContent = taunt;
  copyConfirmMsg.textContent = "";
  currentShareUrl = null;
  currentShareTextKey = "share.text";
  currentShareTextVars = { streak: offlineStreak };
  shareOverlay.classList.add("active");

  currentShareUrl = await createShareLink(offlineStreak, champion, scoreLabel, taunt);
});

closeShareBtn.addEventListener("click", () => {
  shareOverlay.classList.remove("active");
});

copyShareLinkBtn.addEventListener("click", async () => {
  if (!currentShareUrl) {
    copyConfirmMsg.textContent = t("share.linkError");
    return;
  }
  try {
    await navigator.clipboard.writeText(currentShareUrl);
    copyConfirmMsg.textContent = t("share.linkCopied");
  } catch (err) {
    copyConfirmMsg.textContent = t("share.copyFailed");
  }
});

shareOverlay.addEventListener("click", (e) => {
  if (e.target === shareOverlay) {
    shareOverlay.classList.remove("active");
  }
});

// Görseli üret (canvas), hem indirme hem native paylaşım için kullan
async function generateShareImage() {
  const canvas = await html2canvas(shareCardCapture, {
    backgroundColor: null,
    scale: 2 // daha keskin/yüksek çözünürlük
  });
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

downloadShareImageBtn.addEventListener("click", async () => {
  downloadShareImageBtn.textContent = t("share.preparing");
  const blob = await generateShareImage();
  const file = new File([blob], "nba-connect-run.png", { type: "image/png" });

  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: getShareText() });
      downloadShareImageBtn.textContent = t("share.downloadBtn");
      return;
    } catch (err) {
      // kullanıcı iptal ettiyse indirmeye düş
    }
  }

  // Masaüstü / paylaşım desteklemeyen tarayıcı: doğrudan indir
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "nba-connect-run.png";
  link.click();
  URL.revokeObjectURL(url);
  downloadShareImageBtn.textContent = t("share.downloadBtn");
});

// Platforma özel hızlı paylaşım (link + kısa metin)
shareXBtn.addEventListener("click", () => {
  const text = encodeURIComponent(t(currentShareTextKey, currentShareTextVars));
  const url = encodeURIComponent(currentShareUrl || "");
  window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, "_blank");
});

shareFacebookBtn.addEventListener("click", () => {
  const url = encodeURIComponent(currentShareUrl || "");
  window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, "_blank");
});

shareWhatsappBtn.addEventListener("click", () => {
  const text = encodeURIComponent(getShareText());
  window.open(`https://wa.me/?text=${text}`, "_blank");
});

shareRedditBtn.addEventListener("click", () => {
  const title = encodeURIComponent(t(currentShareTextKey, currentShareTextVars));
  const url = encodeURIComponent(currentShareUrl || "");
  window.open(`https://reddit.com/submit?title=${title}&url=${url}`, "_blank");
});

// ==========================================
// DİL DEĞİŞİNCE DİNAMİK ALANLARI TAZELE
// ==========================================
document.addEventListener("langchange", () => {
  if (document.getElementById("game-screen").classList.contains("active")) {
    scoreLabel.textContent = t("game.streakLabel");
  }

  if (document.getElementById("online-gameover-screen").classList.contains("active") && onlineMatchResult) {
    const { iWon, myScore, oppScore } = onlineMatchResult;
    refreshOnlineGameoverLocalizedTexts();
    onlineGameoverTitle.textContent = iWon ? t("onlineGameover.titleWon") : t("onlineGameover.titleLost");
    onlineFinalSeries.textContent = `${myScore} - ${oppScore}`;

    const myGuesses = onlineGuessHistory.filter((g) => g.playerId === socket.id);
    const oppGuesses = onlineGuessHistory.filter((g) => g.playerId !== socket.id);
    renderGuessHistoryList(myGuessHistoryList, myGuesses);
    renderGuessHistoryList(opponentGuessHistoryList, oppGuesses);
  }
});

// BAŞLANGIÇ TETİKLEMESİ
loadData();