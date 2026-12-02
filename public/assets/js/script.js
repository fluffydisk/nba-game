import { createAdminDashboard } from "./game/admin.js";
import { createChallenges } from "./game/challenges.js";
import { createGameHistory } from "./game/history.js";
import { createShareCard } from "./game/share.js";
import { createTimeAttack } from "./game/time-attack.js";
import { LOGO_BASE_URL, SERVER_URL, loadTeams, normalizeText, searchPlayers } from "./game/catalog.js";
import { escapeHtml, getUserInitials } from "./game/presentation.js";
import { createRankings } from "./game/rankings.js";
import { playCorrect, playWrong, playCountdownTick, playCountdownFinal, playSeriesWin, playSeriesLose } from "./game/sound.js";

// ==========================================
// GLOBAL DEĞİŞKENLER & DOM REFERANSLARI
// ==========================================

let teamsData = [];
const playersData = [];
const loadAllLeaderboards = createRankings(auth);
const openAdminDashboard = createAdminDashboard({ auth, changeScreen });
const { loadGameHistory, saveGameToHistory } = createGameHistory(auth);
const loadChallenges = createChallenges({
  auth, changeScreen, getTeams: () => teamsData, playersData, searchPlayerSuggestions
});
const { prepareAndPreRenderShareImage, openShareOverlay, closeShareOverlay } = createShareCard({
  getOnlineResult: () => onlineMatchResult,
  getTimeAttackResult: () => timeAttack.state
});

async function loadData() {
  try {
    teamsData = await loadTeams();
  } catch (error) {
    console.error("Could not load teams:", error);
  }
}

async function searchPlayerSuggestions(query) {
  try {
    const matches = await searchPlayers(query);
    for (const match of matches) {
      if (!match?.name) continue;
      const index = playersData.findIndex((player) => player.name === match.name);
      if (index === -1) playersData.push(match);
      else playersData[index] = match;
    }
    return matches;
  } catch (error) {
    console.warn("Player search failed:", error);
    return [];
  }
}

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
const opponentNameLabel = document.getElementById("opponent-name-label");
const youNameLabel = document.getElementById("you-name-label");

// Hesap (Firebase Auth) UI
const accountPillBtn = document.getElementById("account-pill-btn");
const accountDropdown = document.getElementById("account-dropdown");
const accountDisplayName = document.getElementById("account-display-name");
const accountUserId = document.getElementById("account-user-id");
const accountAvatar = document.getElementById("account-avatar");
const openAuthModalBtn = document.getElementById("open-auth-modal-btn");
const signOutBtn = document.getElementById("sign-out-btn");
const accountHowToPlayBtn = document.getElementById("account-how-to-play-btn");
const accountMyStatsBtn = document.getElementById("account-my-stats-btn");
const accountAdminBtn = document.getElementById("account-admin-btn");
const accountContactBtn = document.getElementById("account-contact-btn");

// Profile modal DOM
const profileModalOverlay = document.getElementById("profile-modal-overlay");
const closeProfileModalBtn = document.getElementById("close-profile-modal-btn");
const profileAvatarPreview = document.getElementById("profile-avatar-preview");
const profileAvatarPresets = document.getElementById("profile-avatar-presets");
const profileUsernameInput = document.getElementById("profile-username-input");
const profileAvatarUrlInput = document.getElementById("profile-avatar-url-input");
const profileSaveBtn = document.getElementById("profile-save-btn");
const profileFeedbackMessage = document.getElementById("profile-feedback-message");
const profileGoogleBadge = document.getElementById("profile-google-badge");
const profileEmailRow = document.getElementById("profile-email-row");
const profileEmailValue = document.getElementById("profile-email-value");
const profilePasswordSection = document.getElementById("profile-password-section");
const profileCurrentPasswordInput = document.getElementById("profile-current-password-input");
const profileNewPasswordInput = document.getElementById("profile-new-password-input");
const profileConfirmPasswordInput = document.getElementById("profile-confirm-password-input");
const profileChangePasswordBtn = document.getElementById("profile-change-password-btn");
const profileForgotPasswordBtn = document.getElementById("profile-forgot-password-btn");
const profileDeleteAccountBtn = document.getElementById("profile-delete-account-btn");
const profilePasswordFeedbackMessage = document.getElementById("profile-password-feedback-message");
const authModalOverlay = document.getElementById("auth-modal-overlay");
const closeAuthModalBtn = document.getElementById("close-auth-modal-btn");
const authTabSignin = document.getElementById("auth-tab-signin");
const authTabSignup = document.getElementById("auth-tab-signup");
const authSigninForm = document.getElementById("auth-signin-form");
const authSignupForm = document.getElementById("auth-signup-form");
const signinEmailInput = document.getElementById("signin-email-input");
const signinPasswordInput = document.getElementById("signin-password-input");
const signupUsernameInput = document.getElementById("signup-username-input");
const signupEmailInput = document.getElementById("signup-email-input");
const signupPasswordInput = document.getElementById("signup-password-input");
const authGoogleBtn = document.getElementById("auth-google-btn");
const authFeedbackMessage = document.getElementById("auth-feedback-message");

// ==========================================
// YENİ EKRAN REFERANSLARI & MODAL YÖNETİMİ
// ==========================================
const cancelLobbyBtn = document.getElementById("cancel-lobby-btn");
const lobbyWaitingName = document.getElementById("lobby-waiting-name");
const lobbyWaitingCode = document.getElementById("lobby-waiting-code");
const skipTeamBtn = document.getElementById("skip-team-btn");
const skipComboFill = document.getElementById("skip-combo-fill");

const offlinePlayBtn = document.getElementById("offline-play-btn");
const roomSeriesLengthSelect = document.getElementById("room-series-length");
const lobbyPlayerCount = document.getElementById("lobby-player-count");
const timeAttackTimer = document.getElementById("time-attack-timer");
const timeDisplay = document.getElementById("time-display");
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

function renderOpponentLabel() {
  if (!opponentNameLabel) return;
  const rawName = getSafeUsername(currentOpponentName);
  if (!rawName) {
    opponentNameLabel.textContent = "";
    return;
  }
  const name = rawName;
  opponentNameLabel.textContent = "";
  const avatar = document.createElement("span");
  avatar.className = "opponent-inline-avatar";
  if (currentOpponentPhotoUrl) {
    avatar.classList.add("has-photo");
    avatar.style.backgroundImage = `url("${currentOpponentPhotoUrl}")`;
  } else {
    avatar.textContent = getUserInitials(name);
  }
  const text = document.createElement("span");
  text.className = "opponent-inline-text";
  text.textContent = name;
  opponentNameLabel.appendChild(avatar);
  opponentNameLabel.appendChild(text);
}

function renderYouLabel() {
  if (!youNameLabel) return;
  const user = auth.currentUser;
  const isSignedIn = !!(user && !user.isAnonymous);
  youNameLabel.textContent = "";
  const avatar = document.createElement("span");
  avatar.className = "opponent-inline-avatar";
  const text = document.createElement("span");
  text.className = "opponent-inline-text";

  if (isSignedIn) {
    const name = currentUsernameForFallback(user);
    const photoUrl = String(user.photoURL || "").trim() || getProviderPhotoUrl(user);
    if (photoUrl) {
      avatar.classList.add("has-photo");
      avatar.style.backgroundImage = `url("${photoUrl}")`;
    } else {
      avatar.textContent = getUserInitials(name);
    }
    text.textContent = name;
  } else {
    avatar.innerHTML = '<i data-lucide="user"></i>';
    text.textContent = t("auth.guestNameFallback");
  }

  youNameLabel.appendChild(avatar);
  youNameLabel.appendChild(text);
  document.dispatchEvent(new Event("lucide:refresh"));
}

function updateSeriesTracker(scores) {
  const myScore = scores[socket.id] || 0;
  const opponentId = Object.keys(scores).find((id) => id !== socket.id);
  const oppScore = opponentId ? scores[opponentId] : 0;
  renderSeriesTracker(myScore, oppScore, currentWinTarget);
}

function setHudForMode(mode) {
  const isOnline = mode === "online";
  const isTimeAttack = mode === "timeAttack";
  gameScreen.classList.toggle("mode-online", isOnline);
  gameScreen.classList.toggle("mode-time-attack", isTimeAttack);
  if (!isTimeAttack) {
    gameScreen.classList.remove("time-warning", "time-critical");
  }
  if (onlineSeriesTracker) {
    onlineSeriesTracker.classList.toggle("active", isOnline);
  }
  if (timeAttackTimer) {
    timeAttackTimer.style.display = isTimeAttack ? "" : "none";
  }
  const opponentHudSide = opponentNameLabel ? opponentNameLabel.closest(".match-hud-opponent") : null;
  if (opponentHudSide) {
    opponentHudSide.style.display = isOnline ? "" : "none";
  }
  if (!isOnline && opponentNameLabel) {
    currentOpponentName = "";
    currentOpponentPhotoUrl = "";
    renderOpponentLabel();
  }
}

function setAuthFeedback(key, type = "") {
  if (!authFeedbackMessage) return;
  authFeedbackMessage.textContent = key ? t(key) : "";
  authFeedbackMessage.className = `feedback-message${type ? ` ${type}` : ""}`;
}

function openAuthModal(defaultTab = "signin") {
  if (!authModalOverlay) return;
  authModalOverlay.classList.add("active");
  switchAuthTab(defaultTab);
  setAuthFeedback("");
}

function closeAuthModal() {
  if (!authModalOverlay) return;
  authModalOverlay.classList.remove("active");
}

function switchAuthTab(tab) {
  const showSignIn = tab === "signin";
  authTabSignin.classList.toggle("active", showSignIn);
  authTabSignup.classList.toggle("active", !showSignIn);
  authSigninForm.classList.toggle("active", showSignIn);
  authSignupForm.classList.toggle("active", !showSignIn);
}

function getSafeUsername(name, fallback = "") {
  const trimmed = String(name || "").trim().slice(0, 24);
  return trimmed || fallback;
}

function getStablePublicUserId(uid) {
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

function getProviderDisplayName(user) {
  if (!user?.providerData?.length) return "";
  for (const provider of user.providerData) {
    const candidate = getSafeUsername(provider?.displayName);
    if (candidate && !isGuestStyleName(candidate)) return candidate;
  }
  return "";
}

function getProviderPhotoUrl(user) {
  if (!user?.providerData?.length) return "";
  for (const provider of user.providerData) {
    const candidate = String(provider?.photoURL || "").trim();
    if (candidate) return candidate;
  }
  return "";
}

function currentUsernameForFallback(user) {
  if (!user) return t("auth.guestNameFallback");
  const fromProfile = getSafeUsername(user.displayName);
  if (fromProfile && (user.isAnonymous || !isGuestStyleName(fromProfile))) return fromProfile;
  const fromProviderProfile = getProviderDisplayName(user);
  if (fromProviderProfile) return fromProviderProfile;
  const fromEmail = getSafeUsername(String(user.email || "").split("@")[0]);
  if (fromEmail) return fromEmail;
  const guestBase = t("auth.guestNameFallback");
  const guestSuffix = getStablePublicUserId(user.uid).slice(-4);
  return `${guestBase}${guestSuffix}`;
}

function refreshAccountAvatar(user, displayName) {
  if (!accountAvatar) return;
  const photoUrl = String(user?.photoURL || "").trim() || getProviderPhotoUrl(user);
  if (photoUrl) {
    accountAvatar.textContent = "";
    accountAvatar.style.backgroundImage = `url("${photoUrl}")`;
    accountAvatar.classList.add("has-photo");
    return;
  }
  accountAvatar.style.backgroundImage = "";
  accountAvatar.classList.remove("has-photo");
  accountAvatar.textContent = getUserInitials(displayName);
}

let adminSnapshotUnsub = null; // holds the unsubscribe fn for the current isAdmin listener

function refreshAccountUi(user) {
  const displayName = currentUsernameForFallback(user);
  if (accountDisplayName) {
    accountDisplayName.textContent = displayName;
  }
  if (accountUserId) {
    accountUserId.textContent = t("auth.userId", { id: getStablePublicUserId(user?.uid) });
  }
  refreshAccountAvatar(user, displayName);
  const isSignedIn = !!(user && !user.isAnonymous);
  if (openAuthModalBtn) {
    openAuthModalBtn.style.display = isSignedIn ? "none" : "block";
  }
  if (signOutBtn) {
    signOutBtn.style.display = isSignedIn ? "block" : "none";
  }
  if (accountAdminBtn) {
    accountAdminBtn.style.display = "none"; // fail closed until confirmed
    if (adminSnapshotUnsub) {
      adminSnapshotUnsub();
      adminSnapshotUnsub = null;
    }
    if (isSignedIn && user?.uid) {
      adminSnapshotUnsub = db.collection("users")
        .doc(user.uid)
        .onSnapshot(
          (doc) => {
            const isAdmin =
              doc.exists &&
              doc.data()?.isAdmin === true;

            accountAdminBtn.style.display =
              isAdmin ? "block" : "none";
          },
          (err) => {
            console.error("Admin listener:", err);
            accountAdminBtn.style.display = "none";
          }
        ); // fail closed on any error too
    }
  }
  renderYouLabel();
}

function authErrorToMessageKey(code) {
  const normalized = String(code || "").toLowerCase();
  if (normalized.includes("username_taken")) return "auth.errors.usernameTaken";
  if (normalized.includes("email-already-in-use")) return "auth.errors.emailInUse";
  if (normalized.includes("invalid-email")) return "auth.errors.invalidEmail";
  if (normalized.includes("weak-password")) return "auth.errors.weakPassword";
  if (normalized.includes("wrong-password")) return "auth.errors.wrongPassword";
  if (normalized.includes("user-not-found")) return "auth.errors.userNotFound";
  if (normalized.includes("popup-closed-by-user")) return "auth.errors.popupClosed";
  return "auth.errors.generic";
}

function isAuthRequiredForButton(buttonId) {
  const button = document.getElementById(buttonId);
  const modeCard = button ? button.closest(".mode-card") : null;
  return modeCard?.dataset.requiresAuth === "true";
}

function handleProtectedModeClick(buttonId, onAllowed) {
  const user = auth.currentUser;
  if (isAuthRequiredForButton(buttonId) && user?.isAnonymous) {
    openAuthModal("signin");
    return;
  }
  onAllowed();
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
  if (matchmakingOverlay) matchmakingOverlay.classList.add("active");
}

function hideMatchmakingOverlay() {
  if (matchmakingOverlay) matchmakingOverlay.classList.remove("active");
}

if (matchmakingOverlay) {
  matchmakingOverlay.addEventListener("click", (e) => {
    // Tıklamanın modal kartın dışındaki karanlık alana yapıldığından emin olun
    if (e.target === matchmakingOverlay) {
      socket.emit("cancelFindMatch");
      hideMatchmakingOverlay();
    }
  });
}

const accountPanelBackdrop = document.getElementById("account-panel-backdrop");
const closeAccountPanelBtn = document.getElementById("close-account-panel-btn");

function openAccountPanel() {
  accountDropdown.classList.add("active");
  if (accountPanelBackdrop) accountPanelBackdrop.classList.add("active");
}

function closeAccountPanel() {
  accountDropdown.classList.remove("active");
  if (accountPanelBackdrop) accountPanelBackdrop.classList.remove("active");
}

if (accountPillBtn && accountDropdown) {
  accountPillBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    accountDropdown.classList.contains("active") ? closeAccountPanel() : openAccountPanel();
  });
}
if (closeAccountPanelBtn) {
  closeAccountPanelBtn.addEventListener("click", closeAccountPanel);
}
if (accountPanelBackdrop) {
  accountPanelBackdrop.addEventListener("click", closeAccountPanel);
}

if (openAuthModalBtn) {
  openAuthModalBtn.addEventListener("click", () => {
    closeAccountPanel();
    openAuthModal("signin");
  });
}

if (accountHowToPlayBtn) {
  accountHowToPlayBtn.addEventListener("click", () => {
    closeAccountPanel();
    openTutorialModal();
  });
}

// Tutorial modal DOM
const tutorialOverlay = document.getElementById("tutorial-overlay");
const tutorialCloseBtn = document.getElementById("tutorial-close-btn");
const tutorialGotItBtn = document.getElementById("tutorial-got-it-btn");

function openTutorialModal() {
  if (!tutorialOverlay) return;
  tutorialOverlay.classList.add("active");
}

function closeTutorialModal() {
  if (!tutorialOverlay) return;
  tutorialOverlay.classList.remove("active");
}

if (tutorialCloseBtn) {
  tutorialCloseBtn.addEventListener("click", closeTutorialModal);
}
if (tutorialGotItBtn) {
  tutorialGotItBtn.addEventListener("click", closeTutorialModal);
}
if (tutorialOverlay) {
  tutorialOverlay.addEventListener("click", (e) => {
    if (e.target === tutorialOverlay) closeTutorialModal();
  });
}

if (accountMyStatsBtn) {
  accountMyStatsBtn.addEventListener("click", () => {
    closeAccountPanel();
    document.querySelector('.bottom-nav-item[data-nav="mystats"]')?.click();
  });
}

if (accountAdminBtn) {
  accountAdminBtn.addEventListener("click", () => {
    closeAccountPanel();
    openAdminDashboard();
  });
}

// ==========================================
// PROFILE MODAL
// ==========================================
const profileBannerAvatar = document.getElementById("profile-banner-avatar");
const profileBannerName = document.getElementById("profile-banner-name");
const profileBannerId = document.getElementById("profile-banner-id");
const profileCoinCount = document.getElementById("profile-coin-count");
const profileStatGames = document.getElementById("profile-stat-games");
const profileStatBScore = document.getElementById("profile-stat-bscore");
const profileStatCoins = document.getElementById("profile-stat-coins");
const profileHistoryList = document.getElementById("profile-history-list");
const profileCoinsHeroVal = document.getElementById("profile-coins-hero-val");
let profileDataCache = null;

function setProfileFeedback(key, type = "") {
  if (!profileFeedbackMessage) return;
  profileFeedbackMessage.textContent = key ? t(key) : "";
  profileFeedbackMessage.className = `feedback-message${type ? ` ${type}` : ""}`;
}

function setProfilePasswordFeedback(key, type = "") {
  if (!profilePasswordFeedbackMessage) return;
  profilePasswordFeedbackMessage.textContent = key ? t(key) : "";
  profilePasswordFeedbackMessage.className = `feedback-message${type ? ` ${type}` : ""}`;
}

function updateProfileAvatarPreview(url, fallbackName) {
  if (!profileAvatarPreview) return;
  const clean = String(url || "").trim();
  if (clean) {
    profileAvatarPreview.textContent = "";
    profileAvatarPreview.style.backgroundImage = `url("${clean}")`;
    profileAvatarPreview.classList.add("has-photo");
  } else {
    profileAvatarPreview.style.backgroundImage = "";
    profileAvatarPreview.classList.remove("has-photo");
    profileAvatarPreview.textContent = getUserInitials(fallbackName);
  }
}

function updateProfileBannerAvatar(url, fallbackName) {
  if (!profileBannerAvatar) return;
  const clean = String(url || "").trim();
  if (clean) {
    profileBannerAvatar.textContent = "";
    profileBannerAvatar.style.backgroundImage = `url("${clean}")`;
    profileBannerAvatar.classList.add("has-photo");
  } else {
    profileBannerAvatar.style.backgroundImage = "";
    profileBannerAvatar.classList.remove("has-photo");
    profileBannerAvatar.textContent = getUserInitials(fallbackName);
  }
}

function updateProfileCoinDisplay(coins) {
  const c = typeof coins === "number" ? coins : 0;
  if (profileCoinCount) profileCoinCount.textContent = c;
  if (profileStatCoins) profileStatCoins.textContent = c;
  if (profileCoinsHeroVal) profileCoinsHeroVal.textContent = c;
}

function updateProfilePanel(stats) {
  if (profileStatGames) profileStatGames.textContent = stats.totalTimeAttackGames || 0;
  if (profileStatBScore) profileStatBScore.textContent = stats.bestTimeAttackScore || 0;
}

function renderProfileGameHistory(games) {
  if (!profileHistoryList) return;
  if (!games || games.length === 0) {
    profileHistoryList.innerHTML = `<p class="profile-empty-msg">${t("profile.noGames")}</p>`;
    return;
  }
  let html = '';
  games.forEach((g) => {
    let modeLabel = g.mode;
    if (g.mode === "timeAttack") { modeLabel = "⏱ Time Rush"; }
    else if (g.mode === "online") { modeLabel = "⚔ 1v1 Match"; }
    else { modeLabel = g.mode; }

    let resultHtml = "";
    if (g.result === "win") { resultHtml = '<span class="profile-history-result profile-history-result--win">Win</span>'; }
    else if (g.result === "loss") { resultHtml = '<span class="profile-history-result profile-history-result--loss">Loss</span>'; }

    const dateStr = g.date ? new Date(g.date).toLocaleDateString() : "—";
    const scoreStr = g.score !== null && g.score !== undefined ? g.score : "—";

    html += `
      <div class="profile-history-item">
        <div class="profile-history-item-left">
          <span class="profile-history-mode">${escapeHtml(modeLabel)}</span>
          <span class="profile-history-date">${escapeHtml(dateStr)}</span>
        </div>
        <div class="profile-history-item-right">
          <span class="profile-history-score">${escapeHtml(String(scoreStr))}</span>
          ${resultHtml}
        </div>
      </div>`;
  });
  profileHistoryList.innerHTML = html;
}

async function fetchProfileData() {
  const user = auth.currentUser;
  if (!user || user.isAnonymous) return;
  try {
    const token = await user.getIdToken();
    const res = await fetch(`${SERVER_URL}/api/profile/me`, {
      headers: { "Authorization": `Bearer ${token}` }
    });
    if (!res.ok) return;
    profileDataCache = await res.json();
  } catch (err) {
    console.error("Profile fetch error:", err);
    profileDataCache = null;
    return;
  }

  const p = profileDataCache;
  // Banner
  if (profileBannerName) profileBannerName.textContent = p.username || "Player";
  if (profileBannerId) profileBannerId.textContent = user.uid || "";
  updateProfileBannerAvatar(p.photoURL, p.username);
  updateProfileCoinDisplay(p.coins);
  updateProfilePanel(p.stats || {});
  renderProfileGameHistory(p.recentGames || []);
}

function populateProfileModal(user) {
  if (!user) return;
  const displayName = currentUsernameForFallback(user);
  if (profileUsernameInput) profileUsernameInput.value = user.displayName || "";
  if (profileAvatarUrlInput) profileAvatarUrlInput.value = user.photoURL || "";
  updateProfileAvatarPreview(user.photoURL || getProviderPhotoUrl(user), displayName);
  updateProfileBannerAvatar(user.photoURL || getProviderPhotoUrl(user), displayName);
  if (profileBannerName) profileBannerName.textContent = displayName || "Player";
  if (profileBannerId) profileBannerId.textContent = user.uid || "";

  const providerIds = (user.providerData || []).map((p) => p.providerId);
  const hasGoogle = providerIds.includes("google.com");
  const hasPassword = providerIds.includes("password");

  if (profileGoogleBadge) profileGoogleBadge.style.display = hasGoogle ? "flex" : "none";
  if (profileEmailRow) {
    profileEmailRow.style.display = user.email ? "flex" : "none";
    if (profileEmailValue) profileEmailValue.textContent = user.email || "";
  }
  if (profilePasswordSection) {
    profilePasswordSection.style.display = hasPassword ? "flex" : "none";
  }
}

function switchProfileTab(tabName) {
  document.querySelectorAll(".profile-tab").forEach((t) => {
    t.classList.toggle("active", t.dataset.profileTab === tabName);
    t.setAttribute("aria-selected", t.dataset.profileTab === tabName ? "true" : "false");
  });
  document.querySelectorAll(".profile-tab-panel").forEach((p) => {
    if (p.id === `profile-panel-${tabName}`) {
      p.classList.add("active");
      p.hidden = false;
    } else {
      p.classList.remove("active");
      p.hidden = true;
    }
  });
}

function openProfileModal() {
  if (!profileModalOverlay) return;
  const user = auth.currentUser;
  if (!user || user.isAnonymous) return;
  populateProfileModal(user);
  setProfileFeedback("");
  setProfilePasswordFeedback("");
  if (profileCurrentPasswordInput) profileCurrentPasswordInput.value = "";
  if (profileNewPasswordInput) profileNewPasswordInput.value = "";
  if (profileConfirmPasswordInput) profileConfirmPasswordInput.value = "";
  updateProfileCoinDisplay(0);
  updateProfilePanel({ totalTimeAttackGames: 0, bestTimeAttackScore: 0 });
  renderProfileGameHistory([]);
  switchProfileTab("overview");
  profileModalOverlay.classList.add("active");
  fetchProfileData();
}

function closeProfileModal() {
  if (!profileModalOverlay) return;
  profileModalOverlay.classList.remove("active");
}

// Tab clicking
document.querySelectorAll(".profile-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    switchProfileTab(tab.dataset.profileTab);
  });
});

// Account row click opens profile modal (replaces separate profile button)
const accountRow = document.querySelector(".account-row");
if (accountRow) {
  accountRow.addEventListener("click", () => {
    closeAccountPanel();
    openProfileModal();
  });
}
if (closeProfileModalBtn) {
  closeProfileModalBtn.addEventListener("click", closeProfileModal);
}
if (profileModalOverlay) {
  profileModalOverlay.addEventListener("click", (e) => {
    if (e.target === profileModalOverlay) closeProfileModal();
  });
}
if (profileAvatarPresets) {
  profileAvatarPresets.addEventListener("click", (e) => {
    const btn = e.target.closest(".profile-avatar-option");
    if (!btn) return;
    const url = btn.getAttribute("data-avatar-url") || "";
    if (profileAvatarUrlInput) profileAvatarUrlInput.value = url;
    updateProfileAvatarPreview(url, profileUsernameInput?.value);
  });
}
if (profileAvatarUrlInput) {
  profileAvatarUrlInput.addEventListener("input", () => {
    updateProfileAvatarPreview(profileAvatarUrlInput.value, profileUsernameInput?.value);
  });
}

if (profileSaveBtn) {
  profileSaveBtn.addEventListener("click", async () => {
    const user = auth.currentUser;
    if (!user || user.isAnonymous) return;

    const newUsername = getSafeUsername(profileUsernameInput?.value);
    const newAvatarUrl = String(profileAvatarUrlInput?.value || "").trim();

    if (newUsername.length < 2) {
      setProfileFeedback("profile.errors.usernameTooShort", "wrong");
      return;
    }
    if (newAvatarUrl) {
      try { new URL(newAvatarUrl); } catch {
        setProfileFeedback("profile.errors.invalidAvatarUrl", "wrong");
        return;
      }
    }

    profileSaveBtn.disabled = true;
    try {
      await user.updateProfile({
        displayName: newUsername,
        photoURL: newAvatarUrl || null
      });

      const token = await user.getIdToken();
      const res = await fetch(`${SERVER_URL}/api/user/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, username: newUsername, photoURL: newAvatarUrl })
      });

      let payload = null;
      try { payload = await res.json(); } catch { /* server returned non-JSON (e.g. 404 HTML page) */ }

      if (!res.ok) {
        console.error("Profile save failed:", res.status, payload);
        throw new Error(payload?.error || `http_${res.status}`);
      }

      await auth.currentUser?.reload();
      await auth.currentUser?.getIdToken(true);
      refreshAccountUi(auth.currentUser);
      reconnectSocketWithFreshAuth();
      setProfileFeedback("profile.success.saved", "correct");
    } catch (err) {
      console.error("Profile save error:", err);
      setProfileFeedback("profile.errors.saveFailed", "wrong");
    } finally {
      profileSaveBtn.disabled = false;
    }
  });
}

if (profileChangePasswordBtn) {
  profileChangePasswordBtn.addEventListener("click", async () => {
    const user = auth.currentUser;
    if (!user || !user.email) return;

    const currentPassword = String(profileCurrentPasswordInput?.value || "");
    const newPassword = String(profileNewPasswordInput?.value || "");
    const confirmPassword = String(profileConfirmPasswordInput?.value || "");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setProfilePasswordFeedback("profile.errors.missingFields", "wrong");
      return;
    }
    if (newPassword !== confirmPassword) {
      setProfilePasswordFeedback("profile.errors.passwordMismatch", "wrong");
      return;
    }
    if (newPassword.length < 6) {
      setProfilePasswordFeedback("profile.errors.weakPassword", "wrong");
      return;
    }

    profileChangePasswordBtn.disabled = true;
    try {
      const credential = firebase.auth.EmailAuthProvider.credential(user.email, currentPassword);
      await user.reauthenticateWithCredential(credential);
      await user.updatePassword(newPassword);
      setProfilePasswordFeedback("profile.success.passwordChanged", "correct");
      profileCurrentPasswordInput.value = "";
      profileNewPasswordInput.value = "";
      profileConfirmPasswordInput.value = "";
    } catch (err) {
      console.error("Password change error:", err);
      if (err?.code === "auth/wrong-password") {
        setProfilePasswordFeedback("profile.errors.wrongCurrentPassword", "wrong");
      } else {
        setProfilePasswordFeedback(authErrorToMessageKey(err?.code), "wrong");
      }
    } finally {
      profileChangePasswordBtn.disabled = false;
    }
  });
}

if (profileForgotPasswordBtn) {
  profileForgotPasswordBtn.addEventListener("click", async () => {
    const user = auth.currentUser;
    if (!user?.email) {
      setProfilePasswordFeedback("profile.errors.noEmailOnAccount", "wrong");
      return;
    }
    try {
      await auth.sendPasswordResetEmail(user.email);
      setProfilePasswordFeedback("profile.success.resetEmailSent", "correct");
    } catch (err) {
      setProfilePasswordFeedback(authErrorToMessageKey(err?.code), "wrong");
    }
  });
}

if (accountContactBtn) {
  accountContactBtn.addEventListener("click", () => {
    closeAccountPanel();
    window.location.href = "mailto:support@hoopknowledge.com";
  });
}

// Social media button links
const SOCIAL_URLS = {
  x: "https://x.com/h00pknowledge",
  discord: "https://www.discord.com/invite/CJNPCJhHFg/",
  instagram: "https://www.instagram.com/hoopknowledgecom/",
  tiktok: "https://www.tiktok.com/@hoopknowledgecom"
};
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-social]");
  if (!btn) return;
  const platform = btn.getAttribute("data-social");
  const url = SOCIAL_URLS[platform];
  if (url) window.open(url, "_blank", "noopener");
});
if (closeAuthModalBtn) {
  closeAuthModalBtn.addEventListener("click", closeAuthModal);
}
if (authModalOverlay) {
  authModalOverlay.addEventListener("click", (e) => {
    if (e.target === authModalOverlay) closeAuthModal();
  });
}
if (authTabSignin) authTabSignin.addEventListener("click", () => switchAuthTab("signin"));
if (authTabSignup) authTabSignup.addEventListener("click", () => switchAuthTab("signup"));

if (authSigninForm) {
  authSigninForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = String(signinEmailInput.value || "").trim();
    const password = String(signinPasswordInput.value || "");
    if (!email || !password) {
      setAuthFeedback("auth.errors.missingFields", "wrong");
      return;
    }
    try {
      const currentUser = auth.currentUser;
      if (currentUser && currentUser.isAnonymous) {
        const credential = firebase.auth.EmailAuthProvider.credential(email, password);
        try {
          await currentUser.linkWithCredential(credential);
        } catch (err) {
          if (err?.code === "auth/credential-already-in-use") {
            await auth.signInWithEmailAndPassword(email, password);
          } else {
            throw err;
          }
        }
      } else {
        await auth.signInWithEmailAndPassword(email, password);
      }
      await auth.currentUser?.reload();
      await auth.currentUser?.getIdToken(true);
      refreshAccountUi(auth.currentUser);
      syncProfileWithServer(auth.currentUser);
      reconnectSocketWithFreshAuth();
      setAuthFeedback("auth.success.signedIn", "correct");
      closeAuthModal();
    } catch (err) {
      setAuthFeedback(authErrorToMessageKey(err?.code), "wrong");
    }
  });
}

if (authSignupForm) {
  authSignupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = getSafeUsername(signupUsernameInput.value);
    const email = String(signupEmailInput.value || "").trim();
    const password = String(signupPasswordInput.value || "");
    if (!username || !email || !password) {
      setAuthFeedback("auth.errors.missingFields", "wrong");
      return;
    }
    try {
      const currentUser = auth.currentUser;
      if (currentUser && currentUser.isAnonymous) {
        const credential = firebase.auth.EmailAuthProvider.credential(email, password);
        await currentUser.linkWithCredential(credential);
        await currentUser.updateProfile({ displayName: username });
        trackEngagementEvent("conversion_guest_to_registered");
      } else {
        const cred = await auth.createUserWithEmailAndPassword(email, password);
        if (cred.user) {
          await cred.user.updateProfile({ displayName: username });
        }
      }
      await auth.currentUser?.reload();
      await auth.currentUser?.getIdToken(true);
      console.log("[signup] auth ready, uid:", auth.currentUser?.uid, "isAnonymous:", auth.currentUser?.isAnonymous);
      refreshAccountUi(auth.currentUser);
      await syncProfileWithServer(auth.currentUser);
      reconnectSocketWithFreshAuth();
      setAuthFeedback("auth.success.signedUp", "correct");
      closeAuthModal();
    } catch (err) {
      console.error("[signup] failed:", err?.code || err?.message || err);
      setAuthFeedback(authErrorToMessageKey(err?.code), "wrong");
    }
  });
}

if (authGoogleBtn) {
  authGoogleBtn.addEventListener("click", async () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      const currentUser = auth.currentUser;
      let authResult = null;
      if (currentUser && currentUser.isAnonymous) {
        try {
          authResult = await currentUser.linkWithPopup(provider);
        } catch (err) {
          if (err?.code === "auth/credential-already-in-use") {
            authResult = await auth.signInWithCredential(err.credential);
          } else {
            throw err;
          }
        }
      } else {
        authResult = await auth.signInWithPopup(provider);
      }
      const googleProfile = authResult?.additionalUserInfo?.profile || {};
      const resolvedName = getSafeUsername(googleProfile.name) || getSafeUsername(auth.currentUser?.displayName);
      const resolvedPhoto = String(googleProfile.picture || auth.currentUser?.photoURL || "").trim();
      if (auth.currentUser && (resolvedName || resolvedPhoto)) {
        await auth.currentUser.updateProfile({
          displayName: resolvedName || auth.currentUser.displayName || null,
          photoURL: resolvedPhoto || auth.currentUser.photoURL || null
        });
      }
      await auth.currentUser?.reload();
      await auth.currentUser?.getIdToken(true);
      refreshAccountUi(auth.currentUser);
      syncProfileWithServer(auth.currentUser);
      reconnectSocketWithFreshAuth();
      setAuthFeedback("auth.success.signedIn", "correct");
      closeAuthModal();
    } catch (err) {
      setAuthFeedback(authErrorToMessageKey(err?.code), "wrong");
    }
  });
}

if (signOutBtn) {
  signOutBtn.addEventListener("click", async () => {
    try {
      await auth.signOut();
      reconnectSocketWithFreshAuth();
      setAuthFeedback("");
      closeAuthModal();
      closeAccountPanel();
    } catch (err) {
      setAuthFeedback(authErrorToMessageKey(err?.code), "wrong");
    }
  });
}

if (profileDeleteAccountBtn) {
  profileDeleteAccountBtn.addEventListener("click", async () => {
    const user = auth.currentUser;
    if (!user || user.isAnonymous) return;

    const confirmed = await showConfirm(t("profile.deleteAccountConfirm"));
    if (!confirmed) return;

    profileDeleteAccountBtn.disabled = true;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${SERVER_URL}/api/account/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token })
      });
      if (!res.ok) throw new Error("delete_failed");

      // GÜNCELLEME: Sayfa yenilenme sürecine girdi, auth tetiklenmelerini engelle
      window.isTransitioning = true; 

      await auth.signOut();
      showToast(t("profile.deleteAccountSuccess"), "success");
      closeProfileModal();
      closeAccountPanel();
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      console.error("Account delete error:", err);
      showToast(t("profile.deleteAccountError"), "error");
      profileDeleteAccountBtn.disabled = false;
    }
  });
}

let gameMode = "online"; // "online" | "timeAttack"
let isCurrentHost = false;
let timeAttackResultTimer;
const timeAttack = createTimeAttack({
  onUpdate: updateTimeAttackHud,
  onRound: renderTimeAttackRound,
  onAnswer: renderTimeAttackAnswer,
  onFinish: finishTimeAttackGame,
  onTick(seconds) {
    playCountdownTick();
    if (seconds === 5) playCountdownFinal();
  }
});

// Online mod: doğru bilinen oyuncuların geçmişi (oyun bitiş ekranında gösterilecek)
let onlineGuessHistory = [];
let onlineMatchResult = null;
let currentOpponentName = "";
let currentOpponentPhotoUrl = "";

const scoreLabel = document.getElementById("score-label");
const timeAttackFeedbackCard = document.getElementById("time-attack-feedback-card");
const timeAttackFeedbackTitle = document.getElementById("time-attack-feedback-title");
const timeAttackFeedbackBody = document.getElementById("time-attack-feedback-body");
const timeAttackFeedbackDelta = document.getElementById("time-attack-feedback-delta");
const timeAttackGameoverOverlay = document.getElementById("time-attack-gameover-overlay");
const timeAttackFinalScoreDisplay = document.getElementById("time-attack-final-score-display");
const timeAttackRestartBtn = document.getElementById("time-attack-restart-btn");
const timeAttackHomeBtn = document.getElementById("time-attack-home-btn");

// Online oyun bitiş ekranı referansları
const onlineGameoverTitle = document.getElementById("online-gameover-title");
const onlineFinalSeries = document.getElementById("online-final-series");
const myGuessHistoryList = document.getElementById("my-guess-history");
const opponentGuessHistoryList = document.getElementById("opponent-guess-history");
const onlineShareRunBtn = document.getElementById("online-share-run-btn");
const onlineRestartBtn = document.getElementById("online-restart-btn");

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
let reelGeneration = 0;

function spinReel(card, logoEl, nameEl, finalTeam, { itemCount, duration, startDelay, generation }, onDone) {
  setTimeout(() => {
    if (generation !== reelGeneration) return;
    const randomTeams = [];
    for (let i = 0; i < itemCount - 1; i++) {
      randomTeams.push(pickRandomTeam(finalTeam.id));
    }
    randomTeams.push(finalTeam);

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
    void strip.offsetHeight;

    strip.style.transition = `transform ${duration}ms cubic-bezier(0.13, 0.74, 0.22, 1)`;
    requestAnimationFrame(() => {
      strip.style.transform = "translateY(0px)";
    });


    setTimeout(() => strip.classList.remove("team-reel-strip-spinning"), Math.max(duration - 260, 0));

    setTimeout(() => {
      reelWindow.remove();
      if (generation !== reelGeneration) return;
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
  const generation = ++reelGeneration;
  document.querySelectorAll(".team-reel-window").forEach((reel) => reel.remove());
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
      if (onComplete) setTimeout(() => {
        if (generation === reelGeneration) onComplete();
      }, 100);
    }
  };

  spinReel(teamACard, teamALogo, teamAName, finalTeamA, { itemCount: 14, duration: 1000, startDelay: 0, generation }, handleReelDone);
  spinReel(teamBCard, teamBLogo, teamBName, finalTeamB, { itemCount: 14, duration: 1000, startDelay: 220, generation }, handleReelDone);
}

// ==========================================
// ONLINE MOD - SOCKET.IO BAĞLANTISI
// ==========================================

// ==========================================
// GDPR-COMPLIANT VISIT TRACKING
// No IP address, no cookie, no fingerprint. A flag lives only in
// sessionStorage (wiped when the tab/browser closes), so each browser
// session pings the server at most once, purely to bump a daily counter.
// ==========================================
(function trackVisitOnce() {
  try {
    if (sessionStorage.getItem("hk_visit_tracked")) return;
    sessionStorage.setItem("hk_visit_tracked", "1");

    const params = new URLSearchParams(window.location.search);
    const utmSource = (params.get("utm_source") || params.get("ref") || "").toLowerCase();
    let referrerHost = "";
    try {
      referrerHost = new URL(document.referrer).hostname.toLowerCase();
    } catch {
      // An empty or malformed referrer simply counts as a direct visit.
    }

    const haystack = `${utmSource} ${referrerHost}`;
    let source = "direct";
    if (haystack.includes("tiktok")) source = "tiktok";
    else if (haystack.includes("instagram")) source = "instagram";
    else if (haystack.includes("twitter") || haystack.includes("x.com")) source = "twitter";
    else if (haystack.includes("facebook")) source = "facebook";
    else if (haystack.includes("youtube")) source = "youtube";
    else if (haystack.includes("google")) source = "google";
    else if (referrerHost && !referrerHost.includes("hoopknowledge")) source = "other";

    fetch(`${SERVER_URL}/api/track-visit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source })
    }).catch(() => {});
  } catch (err) {
    // sessionStorage unavailable (e.g. some private-browsing edge cases) - skip silently
  }
})();

function trackEngagementEvent(eventName) {
  try {
    fetch(`${SERVER_URL}/api/track-event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: eventName })
    }).catch(() => {});
  } catch {
    // Tracking is best-effort; an unavailable browser API must not affect play.
  }
}

const socket = io(SERVER_URL, {
  autoConnect: false, // auth hazır olmadan bağlanma
  auth: (cb) => {
    const user = auth.currentUser;
    if (user) {
      user.getIdToken().then((token) => cb({ token }));
    } else {
      cb({ token: null });
    }
  }
});

window.addEventListener("pagehide", () => {
  if (socket.connected) {
    socket.emit("cancelFindMatch");
    socket.emit("cancelRoom");
    socket.emit("leaveMatch");
  }
});

// Sunucuda users/{uid} dokumaninin var oldugunu garanti eder.
// DOGRUDAN cagrilir (sadece onAuthStateChanged'e guvenilmez), cunku
// Firebase linkWithCredential/linkWithPopup sonrasi (guest -> gercek
// hesap yukseltmesi) onAuthStateChanged TEKRAR TETIKLENMEZ - uid ayni
// kalir, sadece isAnonymous degisir. Bu yuzden sync eskiden hic calismiyordu.
async function syncProfileWithServer(user, attempt = 1) {
  console.log(`[sync-profile] called, attempt ${attempt}, uid=${user?.uid}, isAnonymous=${user?.isAnonymous}`);
  if (!user) {
    console.warn("[sync-profile] aborted: no user object passed");
    return { ok: false, reason: "no_user" };
  }
  if (user.isAnonymous) {
    console.warn("[sync-profile] aborted: user is anonymous, skipping sync", user.uid);
    return { ok: false, reason: "anonymous" };
  }
  try {
    console.log("[sync-profile] fetching idToken...");
    const idToken = await user.getIdToken();
    console.log("[sync-profile] idToken acquired, length:", idToken?.length);
    console.log(`[sync-profile] POST ${SERVER_URL}/api/user/sync-profile`);
    const res = await fetch(`${SERVER_URL}/api/user/sync-profile`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${idToken}`
      }
    });
    console.log("[sync-profile] response status:", res.status);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error("[sync-profile] server rejected sync:", data);
      const err = new Error(data?.error || `http_${res.status}`);
      err.code = data?.error || `http_${res.status}`;
      throw err;
    }
    console.log("[sync-profile] success:", data);
    return { ok: true, data };
  } catch (err) {
    console.error(`[sync-profile] attempt ${attempt} failed:`, err?.code || err?.message || err);
    if (err?.code === "username_taken") throw err; // don't retry, this is final
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, attempt * 2000));
      return syncProfileWithServer(user, attempt + 1);
    }
    throw err;
  }
}

auth.onAuthStateChanged(async (user) => {
  // GÜNCELLEME: Eğer geçiş/yenileme aşamasındaysak arka plan işlemlerini çalıştırma
  if (window.isTransitioning) {
    console.log("[auth] Skipping auth readiness during page transition/reload.");
    return;
  }

  try {
    if (!user) {
      await auth.signInAnonymously();
      return; // signInAnonymously bu callback'i tekrar tetikler
    }
    if (user.isAnonymous && !getSafeUsername(user.displayName)) {
      const guestName = `Guest${getStablePublicUserId(user.uid).slice(-4)}`;
      await user.updateProfile({ displayName: guestName });
    }
    if (!user.isAnonymous) {
      const fixedName = currentUsernameForFallback(user);
      const currentName = getSafeUsername(user.displayName);
      const providerPhoto = getProviderPhotoUrl(user);
      const currentPhoto = String(user.photoURL || "").trim();
      const needsNameFix = !currentName || isGuestStyleName(currentName);
      const needsPhotoFix = !currentPhoto && !!providerPhoto;
      if (needsNameFix || needsPhotoFix) {
        await user.updateProfile({
          displayName: needsNameFix ? fixedName : user.displayName,
          photoURL: needsPhotoFix ? providerPhoto : user.photoURL
        });
        await user.reload();
        user = auth.currentUser || user;
      }
    }
    refreshAccountUi(user);

    if (!user.isAnonymous) {
      try {
        // Wait until the server has created/updated users/{uid}
        await syncProfileWithServer(user);

        // Refresh the UI AFTER the document definitely exists.
        refreshAccountUi(user);
      } catch (err) {
        console.error("Profile sync failed:", err);
      }
    }

    if (!socket.connected) {
      socket.connect();
    }
  } catch (err) {
    console.error("Auth state preparation error:", err);
  }
});

// NOT: auth.onIdTokenChanged ARTIK global socket reconnect yapmıyor.
// Firebase token'ı arka planda otomatik yeniliyor; bu her seferinde
// socket'i kopar/bağla yapmak, aktif bir maçın/lobinin sunucudaki
// (host id / room id) eşleşmesini kaybetmesine sebep oluyordu.
// Bu yüzden reconnect artık SADECE kullanıcının bilinçli giriş/çıkış
// yaptığı anlarda (sign in / sign up / google / sign out) tetikleniyor.
function reconnectSocketWithFreshAuth() {
  if (socket.connected) {
    socket.disconnect();
  }
  socket.connect();
}

// Socket baglanti durumu gostergesi
const connectionIndicator = document.getElementById("connection-indicator");

// Local dev (VS Code Live Server, etc.) still points SERVER_URL at the
// production API cross-origin, so it will legitimately fail/retry forever
// there. Mute the banner entirely in that case instead of nagging locally.
const isLocalDevHost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";

function showConnectionIndicator(text, className = "") {
  if (isLocalDevHost) return;
  if (!connectionIndicator) return;
  connectionIndicator.textContent = text;
  connectionIndicator.className = "connection-indicator" + (className ? ` ${className}` : "");
  connectionIndicator.classList.add("active");
}

function hideConnectionIndicator() {
  if (!connectionIndicator) return;
  connectionIndicator.classList.remove("active");
}

socket.on("connect", () => {
  hideConnectionIndicator();
});

socket.on("disconnect", () => {
  showConnectionIndicator(t("connection.disconnected"), "");
});

socket.on("connect_error", () => {
  showConnectionIndicator(t("connection.error"), "");
});

socket.on("reconnect_attempt", () => {
  showConnectionIndicator(t("connection.reconnecting"), "reconnecting");
});

socket.on("reconnect", () => {
  hideConnectionIndicator();
});

socket.on("waitingForOpponent", () => {
  showMatchmakingOverlay();
});

socket.on("matchFound", ({ winTarget, opponent } = {}) => {
  hideMatchmakingOverlay();
  gameMode = "online";
  trackEngagementEvent("game_start_one_vs_one");
  setHudForMode("online");
  currentWinTarget = winTarget || 4;
  onlineGuessHistory = [];
  onlineMatchResult = null;
  renderSeriesTracker(0, 0, currentWinTarget);
  skipTeamBtn.textContent = t("game.skipTeamBtn");
  if (opponentNameLabel) {
    currentOpponentName = opponent?.username || t("auth.guestNameFallback");
    currentOpponentPhotoUrl = String(opponent?.photoURL || "").trim();
    renderOpponentLabel();
  }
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
  if (iWon) playSeriesWin(); else playSeriesLose();

  saveGameToHistory({
    mode: "online",
    score: scores[socket.id] || 0,
    result: iWon ? "win" : "loss",
    opponent: currentOpponentName || null,
    // TODO: online modda coin kazanma implementasyonu — suanda sadece Time Rush mode coin kazandiriyor
    coins: 0
  });

  setTimeout(() => showOnlineGameoverScreen(iWon, scores), 1800);});

socket.on("guessSubmitted", ({ playerId, playerName } = {}) => {
  showGuessBubbleOnce(playerId, playerName);
  playCorrect();
});

socket.on("wrongAnswer", ({ attemptsLeft } = {}) => {
  gameFeedbackMessage.textContent = attemptsLeft > 0
    ? t("game.wrongAnswerAttempts", { left: attemptsLeft })
    : t("game.wrongAnswer");
  gameFeedbackMessage.className = "feedback-message wrong";
  playWrong();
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
// ==========================================
// TOAST VE CONFIRM DIALOG SISTEMI
// ==========================================
const toastEl = document.getElementById("toast");
let toastTimer = null;

function showToast(message, type = "") {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.className = "toast" + (type ? ` toast-${type}` : "");
  toastEl.classList.add("active");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("active"), 3000);
}

const confirmDialogOverlay = document.getElementById("confirm-dialog");
const confirmDialogTitle = document.getElementById("confirm-dialog-title");
const confirmDialogYes = document.getElementById("confirm-dialog-yes");
const confirmDialogNo = document.getElementById("confirm-dialog-no");

function showConfirm(message) {
  return new Promise((resolve) => {
    if (!confirmDialogOverlay || !confirmDialogTitle || !confirmDialogYes || !confirmDialogNo) {
      resolve(true);
      return;
    }
    confirmDialogTitle.textContent = message;
    confirmDialogYes.textContent = t("common.yes");
    confirmDialogNo.textContent = t("common.no");
    confirmDialogOverlay.classList.add("active");

    const cleanup = () => {
      confirmDialogOverlay.classList.remove("active");
      confirmDialogYes.removeEventListener("click", onYes);
      confirmDialogNo.removeEventListener("click", onNo);
    };

    const onYes = () => { cleanup(); resolve(true); };
    const onNo = () => { cleanup(); resolve(false); };

    confirmDialogYes.addEventListener("click", onYes);
    confirmDialogNo.addEventListener("click", onNo);
  });
}

// Backdrop click dismiss for confirm dialog
if (confirmDialogOverlay) {
  confirmDialogOverlay.addEventListener("click", (e) => {
    if (e.target === confirmDialogOverlay) {
      confirmDialogOverlay.classList.remove("active");
    }
  });
}

function clearStartFeedback() {
  startFeedback.textContent = "";
  startFeedback.className = "feedback-message";
}

if (openLobbyHubBtn) {
  openLobbyHubBtn.addEventListener("click", () => {
    handleProtectedModeClick("open-lobby-hub-btn", () => {
      socket.emit("cancelFindMatch");
      hideMatchmakingOverlay();
      clearStartFeedback();
      if (joinFeedbackMessage) joinFeedbackMessage.textContent = "";
      if (tabJoinRoom) tabJoinRoom.classList.add("active");
      if (tabCreateRoom) tabCreateRoom.classList.remove("active");
      if (joinRoomPanel) joinRoomPanel.classList.add("active");
      if (createRoomPanel) createRoomPanel.classList.remove("active");
      changeScreen("lobby-hub-screen");
      socket.emit("listPublicRooms");
    });
  });
}

if (tabJoinRoom) {
  tabJoinRoom.addEventListener("click", () => {
    tabJoinRoom.classList.add("active");
    if (tabCreateRoom) tabCreateRoom.classList.remove("active");
    if (joinRoomPanel) joinRoomPanel.classList.add("active");
    if (createRoomPanel) createRoomPanel.classList.remove("active");
  });
}

if (tabCreateRoom) {
  tabCreateRoom.addEventListener("click", () => {
    tabCreateRoom.classList.add("active");
    if (tabJoinRoom) tabJoinRoom.classList.remove("active");
    if (createRoomPanel) createRoomPanel.classList.add("active");
    if (joinRoomPanel) joinRoomPanel.classList.remove("active");
  });
}

// ==========================================
// ODA (LOBBY) YÖNETİMİ 
// ==========================================

if (quickPlayBtn) {
  quickPlayBtn.addEventListener("click", () => {
    handleProtectedModeClick("quick-play-btn", () => {
      socket.emit("findMatch");
    });
  });
}

if (restartBtn) {
  restartBtn.addEventListener("click", () => {
    closeShareOverlay();
    hideTimeAttackGameoverModal();

    if (gameMode === "timeAttack") {
      startTimeAttackGame();
    } else {
      changeScreen("start-screen");
    }
  });
}

if (timeAttackRestartBtn) {
  timeAttackRestartBtn.addEventListener("click", () => {
    closeShareOverlay();
    startTimeAttackGame();
  });
}

if (timeAttackHomeBtn) {
  timeAttackHomeBtn.addEventListener("click", () => {
    closeShareOverlay();
    hideTimeAttackGameoverModal();
    changeScreen("start-screen");
  });
}

// Şifre alanını gizle/göster
if (roomPrivateCheckbox) {
  roomPrivateCheckbox.addEventListener("change", () => {
    if (roomPasswordInput) roomPasswordInput.style.display = roomPrivateCheckbox.checked ? "block" : "none";
  });
}

// Oda Kurma İsteği
if (confirmCreateRoomBtn) {
  confirmCreateRoomBtn.addEventListener("click", () => {
    socket.emit("createRoom", {
      name: document.getElementById("room-name-input")?.value || "",
      password: roomPasswordInput ? roomPasswordInput.value : "",
      isPrivate: roomPrivateCheckbox ? roomPrivateCheckbox.checked : false,
      seriesLength: roomSeriesLengthSelect ? roomSeriesLengthSelect.value : 7
    });
  });
}

// ==========================================
// LOBİ BEKLEME EKRANI ENTEGRASYONU
// ==========================================
function getDisplayRoomName(name, ownerUsername) {
  const trimmed = String(name || "").trim();
  if (trimmed) return trimmed;
  return t("lobby.roomFromName", { name: ownerUsername || t("auth.guestNameFallback") });
}

function renderLobbyOwnerAvatar(ownerUsername, ownerPhotoURL) {
  const avatarEl = document.getElementById("lobby-owner-avatar");
  if (!avatarEl) return;
  avatarEl.textContent = "";
  avatarEl.style.backgroundImage = "";
  avatarEl.classList.remove("has-photo");
  const photo = String(ownerPhotoURL || "").trim();
  if (photo) {
    avatarEl.classList.add("has-photo");
    avatarEl.style.backgroundImage = `url("${photo}")`;
  } else {
    avatarEl.textContent = getUserInitials(ownerUsername || t("auth.guestNameFallback"));
  }
}

socket.on("roomCreated", ({ roomId, name, ownerUsername, ownerPhotoURL }) => {
  isCurrentHost = true;
  lobbyWaitingName.textContent = getDisplayRoomName(name, ownerUsername);
  renderLobbyOwnerAvatar(ownerUsername, ownerPhotoURL);
  lobbyWaitingCode.textContent = roomId;
  if (startLobbyMatchBtn) startLobbyMatchBtn.style.display = "none";
  if (cancelLobbyBtn) cancelLobbyBtn.textContent = t("lobby.cancelRoomBtn");
  changeScreen("lobby-waiting-screen");
});

socket.on("joinedRoom", ({ roomId, name, ownerUsername, ownerPhotoURL }) => {
  isCurrentHost = false;
  lobbyWaitingName.textContent = getDisplayRoomName(name, ownerUsername);
  renderLobbyOwnerAvatar(ownerUsername, ownerPhotoURL);
  lobbyWaitingCode.textContent = roomId;
  if (startLobbyMatchBtn) startLobbyMatchBtn.style.display = "none";
  if (cancelLobbyBtn) cancelLobbyBtn.textContent = t("lobby.quitRoomBtn");
  changeScreen("lobby-waiting-screen");
});

socket.on("lobbyPlayersUpdate", ({ count, maxPlayers }) => {
  lobbyPlayerCount.textContent = t("lobby.playersCount", { count, max: maxPlayers });
  if (isCurrentHost) {
    if (startLobbyMatchBtn) startLobbyMatchBtn.style.display = count >= 2 ? "block" : "none";
  }
});

startLobbyMatchBtn?.addEventListener("click", () => {
  socket.emit("startLobbyMatch");
});

cancelLobbyBtn?.addEventListener("click", () => {
  socket.emit("cancelRoom");
  isCurrentHost = false;
  changeScreen("start-screen");
});

socket.on("lobbyClosedByHost", () => {
  showToast(t("lobby.hostClosedAlert"), "error");
  changeScreen("start-screen");
});

// Oda Katılma İsteği
confirmJoinRoomBtn?.addEventListener("click", () => {
  const roomId = document.getElementById("join-room-code-input").value.trim();
  const password = document.getElementById("join-room-password-input").value;
  if (!roomId) return;
  socket.emit("joinRoom", { roomId, password });
});

socket.on("joinError", (errorCode) => {
  joinFeedbackMessage.textContent = t(`errors.${errorCode}`);
  joinFeedbackMessage.className = "feedback-message wrong";
});

socket.on("authRequired", () => {
  openAuthModal("signin");
  setAuthFeedback("auth.errors.requiredForMode", "wrong");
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
    li.textContent = t("lobby.roomListItem", {
      name: getDisplayRoomName(room.name, room.ownerUsername),
      count: room.playerCount,
      max: room.maxPlayers,
      code: room.id
    });
    li.addEventListener("click", () => {
      socket.emit("joinRoom", { roomId: room.id, password: "" });
    });
    publicRoomsList.appendChild(li);
  });
});

// ==========================================
// TAKIMI ATLA (OYLAMA)
// ==========================================
skipTeamBtn?.addEventListener("click", () => {
  if (gameMode === "timeAttack") {
    timeAttack.skip();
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
homeLogo?.addEventListener("click", async () => {
  const activeScreen = document.querySelector(".screen.active")?.id;

  if (activeScreen === "game-screen" && gameMode === "online") {
    const confirmed = await showConfirm(t("game.leaveConfirm"));
    if (!confirmed) return;
    socket.emit("leaveMatch");
  }

  if (activeScreen === "game-screen") {
    setHudForMode(null);
  }

  if (activeScreen === "lobby-waiting-screen") {
    socket.emit("cancelRoom");
    isCurrentHost = false;
  }

  if (activeScreen === "lobby-hub-screen") {
    socket.emit("cancelFindMatch");
  }

  document.querySelectorAll(".top-nav-link").forEach(b => b.classList.remove("top-nav-link-active"));
  document.querySelectorAll(".bottom-nav-item").forEach(b => b.classList.remove("active"));
  document.querySelector('.top-nav-link[data-nav="games"]')?.classList.add("top-nav-link-active");
  document.querySelector('.bottom-nav-item[data-nav="games"]')?.classList.add("active");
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
  prepareAndPreRenderShareImage("online");
  changeScreen("online-gameover-screen");
}

onlineRestartBtn?.addEventListener("click", () => {
  closeShareOverlay();
  changeScreen("start-screen");
});

onlineShareRunBtn?.addEventListener("click", () => {
  openShareOverlay();
});

function changeScreen(screenId) {
  if (screenId !== "game-screen" && gameMode === "timeAttack") {
    timeAttack.stop();
    clearTimeout(timeAttackResultTimer);
    gameScreen?.classList.remove("time-warning", "time-critical");
    hideTimeAttackGameoverModal();
    hideTimeAttackFeedbackCard();
    gameMode = "online";
  }
  screens.forEach(s => s.classList.remove("active"));
  const targetScreen = document.getElementById(screenId);
  if (targetScreen) targetScreen.classList.add("active");
}

let showSuggestionsReq = 0;
async function showSuggestions(inputValue) {
  suggestionsList.innerHTML = "";

  if (inputValue.trim().length === 0) {
    suggestionsList.classList.remove("active");
    return;
  }

  const reqId = ++showSuggestionsReq;
  // Server-side debounced search (race-safe: only the latest request renders)
  const matches = await searchPlayerSuggestions(inputValue);

  if (reqId !== showSuggestionsReq) return; // a newer keystroke superseded this one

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
      if (gameMode === "timeAttack") {
        checkTimeAttackAnswer(player.name);
      } else {
        showGuessBubbleOnce(socket.id, player.name);
        socket.emit("submitAnswer", { answer: player.name });
      }
    });
    suggestionsList.appendChild(li);
  });

  suggestionsList.classList.add("active");
}

// Input debounce: 250ms gecikmeli server-side arama
let inputDebounceTimer = null;
playerInput?.addEventListener("input", (e) => {
  clearTimeout(inputDebounceTimer);
  inputDebounceTimer = setTimeout(() => showSuggestions(e.target.value), 250);
});

playerInput?.addEventListener("keydown", (event) => {
  if (event.key === "Tab" || event.key === "ArrowDown") {
    const items = suggestionsList.querySelectorAll("li");
    if (items.length > 0) {
      event.preventDefault();
      const current = suggestionsList.querySelector("li.is-active");
      let nextIndex = current ? Array.from(items).indexOf(current) + 1 : 0;
      nextIndex = nextIndex % items.length;
      items.forEach((li) => li.classList.remove("is-active"));
      items[nextIndex].classList.add("is-active");
      items[nextIndex].scrollIntoView({ block: "nearest" });
      playerInput.value = items[nextIndex].textContent;
    }
    return;
  }

  if (event.key === "ArrowUp") {
    const items = suggestionsList.querySelectorAll("li");
    if (items.length > 0) {
      event.preventDefault();
      const current = suggestionsList.querySelector("li.is-active");
      let prevIndex = current ? Array.from(items).indexOf(current) - 1 : items.length - 1;
      prevIndex = ((prevIndex % items.length) + items.length) % items.length;
      items.forEach((li) => li.classList.remove("is-active"));
      items[prevIndex].classList.add("is-active");
      items[prevIndex].scrollIntoView({ block: "nearest" });
      playerInput.value = items[prevIndex].textContent;
    }
    return;
  }

  if (event.key === "Enter") {
    event.preventDefault();

    const activeSuggestion = suggestionsList.querySelector("li.is-active") || suggestionsList.querySelector("li");
    if (activeSuggestion) {
      activeSuggestion.click();
    }
    // No matching suggestion: the typed text isn't a real player name, so
    // we don't submit it. This is also enforced server-side, but skipping
    // the emit here avoids wasting the rate-limited submitAnswer call on
    // input we already know will be rejected.
    suggestionsList.classList.remove("active");
  }
});

document.addEventListener("click", (e) => {
  if (suggestionsList && e.target !== playerInput) {
    suggestionsList.classList.remove("active");
  }
});

// ==========================================
// ZAMANA KARŞI MODU (TEK KİŞİLİK)
// ==========================================
offlinePlayBtn?.addEventListener("click", () => {
  if (!teamsData || teamsData.length < 2) {
    showToast(t("game.dataError"), "error");
    return;
  }

  socket.emit("cancelFindMatch");
  hideMatchmakingOverlay();

  startTimeAttackGame();
});

// ==========================================
// ZAMANA KARŞI MODU FONKSİYONLARI
// ==========================================
function hideTimeAttackFeedbackCard() {
  if (!timeAttackFeedbackCard) return;
  timeAttackFeedbackCard.hidden = true;
  timeAttackFeedbackTitle.textContent = "";
  timeAttackFeedbackBody.textContent = "";
  timeAttackFeedbackDelta.textContent = "";
}


function showTimeAttackGameoverModal() {
  if (timeAttackFinalScoreDisplay) {
    timeAttackFinalScoreDisplay.textContent = timeAttack.state.score;
  }
  if (timeAttackGameoverOverlay) {
    timeAttackGameoverOverlay.classList.add("active");
    timeAttackGameoverOverlay.setAttribute("aria-hidden", "false");
  }
}

function hideTimeAttackGameoverModal() {
  if (!timeAttackGameoverOverlay) return;
  timeAttackGameoverOverlay.classList.remove("active");
  timeAttackGameoverOverlay.setAttribute("aria-hidden", "true");
}

function startTimeAttackGame() {
  clearTimeout(timeAttackResultTimer);
  gameMode = "timeAttack";
  trackEngagementEvent("game_start_time_rush");
  setHudForMode("timeAttack");
  hideTimeAttackGameoverModal();
  if (scoreLabel) scoreLabel.textContent = t("game.foundLabel");
  changeScreen("game-screen");
  timeAttack.start(teamsData);
}

function updateTimeAttackSkipButton() {
  const { skips, seconds } = timeAttack.state;
  skipTeamBtn.textContent = t("game.swapTeamsBtn", { count: skips });
  skipTeamBtn.disabled = skips <= 0 || seconds <= 0;
}

function updateTimeAttackHud({ score, seconds }, streakFraction) {
  if (timeDisplay) timeDisplay.textContent = seconds;
  gameScreen.classList.toggle("time-warning", seconds <= 15 && seconds > 5);
  gameScreen.classList.toggle("time-critical", seconds <= 5);
  const scoreDisplay = document.getElementById("score-display");
  if (scoreDisplay) scoreDisplay.textContent = score;
  if (skipComboFill) skipComboFill.style.width = `${streakFraction * 100}%`;
  updateTimeAttackSkipButton();
}

function finishTimeAttackGame(score) {
  playerInput.disabled = true;
  playerInput.value = "";
  suggestionsList.classList.remove("active");
  gameFeedbackMessage.textContent = t("game.timeUp");
  gameFeedbackMessage.className = "feedback-message wrong";
  saveTimeAttackScoreToServer(score, score);
  saveGameToHistory({ mode: "timeAttack", score, coins: score });
  prepareAndPreRenderShareImage("timeAttack");
  timeAttackResultTimer = setTimeout(showTimeAttackGameoverModal, 650);
}

async function saveTimeAttackScoreToServer(score, coins = 0) {
  const user = auth.currentUser;
  if (!user || user.isAnonymous || score <= 0) return;
  try {
    const token = await user.getIdToken();
    await fetch(`${SERVER_URL}/api/score/timeattack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, score, coins })
    });
  } catch (err) {
    console.error("TimeAttack score save error:", err);
  }
}

function renderTimeAttackRound([teamA, teamB], markReady) {
  showSuggestionsReq++;
  clearTimeout(inputDebounceTimer);
  suggestionsList.replaceChildren();
  suggestionsList.classList.remove("active");
  playerInput.value = "";
  playerInput.disabled = true;
  gameFeedbackMessage.textContent = "";
  gameFeedbackMessage.className = "feedback-message";
  hideTimeAttackFeedbackCard();
  playTeamRouletteAnimation(teamA, teamB, () => {
    if (!markReady()) return;
    playerInput.disabled = false;
    playerInput.focus();
  });
}

function checkTimeAttackAnswer(name) {
  const guess = normalizeText(name);
  timeAttack.answer(playersData.find((player) => normalizeText(player.name) === guess));
}

function renderTimeAttackAnswer({ difficulty, reward, penalty }) {
  playerInput.disabled = true;
  if (!reward) {
    showGuessBubble(t("game.wrongTimePenalty", { seconds: penalty }), "warning");
    playWrong();
    return;
  }
  gameFeedbackMessage.textContent = t(reward.labelKey);
  gameFeedbackMessage.className = `feedback-message correct reward-${difficulty}`;
  showTimeRushRewardEffect(difficulty, reward);
  playCorrect(difficulty);
}

function showTimeRushRewardEffect(difficulty, reward) {
  if (!guessBubbleTrack) return;
  const badge = document.createElement("div");
  badge.className = `reward-float-badge reward-${difficulty}`;
  const icon = document.createElement("span");
  icon.className = "reward-icon";
  icon.textContent = reward.icon;
  const text = document.createElement("span");
  text.className = "reward-text";
  text.textContent = t(reward.labelKey);
  const detail = document.createElement("span");
  detail.className = "reward-detail";
  detail.textContent = `+${reward.points}P • +${reward.timeBonus}s`;
  badge.appendChild(icon);
  badge.appendChild(text);
  badge.appendChild(detail);
  guessBubbleTrack.appendChild(badge);
  badge.addEventListener("animationend", () => badge.remove());

  if (difficulty === "hard" && gameScreen) {
    gameScreen.classList.add("screen-shake-hard");
    setTimeout(() => gameScreen.classList.remove("screen-shake-hard"), 450);
  }
}

// ==========================================
// DİL DEĞİŞİNCE DİNAMİK ALANLARI TAZELE
// ==========================================
document.addEventListener("langchange", () => {
  refreshAccountUi(auth.currentUser);
  if (document.getElementById("game-screen")?.classList.contains("active")) {
    scoreLabel && (scoreLabel.textContent = gameMode === "timeAttack" ? t("game.foundLabel") : t("game.streakLabel"));
    if (gameMode === "timeAttack") updateTimeAttackSkipButton();
  }

  if (document.getElementById("online-gameover-screen")?.classList.contains("active") && onlineMatchResult) {
    const { iWon, myScore, oppScore } = onlineMatchResult;
    refreshOnlineGameoverLocalizedTexts();
    onlineGameoverTitle.textContent = iWon ? t("onlineGameover.titleWon") : t("onlineGameover.titleLost");
    onlineFinalSeries.textContent = `${myScore} - ${oppScore}`;

    const myGuesses = onlineGuessHistory.filter((g) => g.playerId === socket.id);
    const oppGuesses = onlineGuessHistory.filter((g) => g.playerId !== socket.id);
    renderGuessHistoryList(myGuessHistoryList, myGuesses);
    renderGuessHistoryList(opponentGuessHistoryList, oppGuesses);
  }

  if (gameMode === "online" && opponentNameLabel && currentOpponentName) {
    renderOpponentLabel();
  }

  // Re-render any dynamically-built (non data-i18n) panels that are
  // currently visible, so switching language while already on that screen
  // doesn't leave stale text from the previous language frozen in place.
  if (document.getElementById("mystats-screen")?.classList.contains("active")) {
    loadGameHistory();
  }

  if (document.getElementById("leaderboard-screen")?.classList.contains("active")) {
    loadAllLeaderboards();
  }

  if (document.getElementById("challenges-screen")?.classList.contains("active")) {
    loadChallenges();
  }
});

// ---------- ALT MENÜ (BOTTOM NAV) ----------
function applyBottomNavTarget(btn) {
  document.querySelectorAll(".bottom-nav-item").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  if (btn.dataset.nav === "play") {
    document.getElementById("quick-play-btn")?.click();
    return;
  }

  if (btn.dataset.nav === "games") {
    changeScreen("start-screen");
    return;
  }

  if (btn.dataset.nav === "leaderboards") {
    changeScreen("leaderboard-screen");
    loadAllLeaderboards();
    return;
  }

  if (btn.dataset.nav === "mystats") {
    changeScreen("mystats-screen");
    loadGameHistory();
    return;
  }

  if (btn.dataset.nav === "challenges") {
    changeScreen("challenges-screen");
    loadChallenges("daily");
    trackEngagementEvent("game_start_challenges");
    return;
  }

  document.querySelector(".mode-grid")?.scrollIntoView({ behavior: "smooth" });
}

document.querySelectorAll(".bottom-nav-item").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const activeScreen = document.querySelector(".screen.active")?.id;
    const matchInProgress = activeScreen === "game-screen" && gameMode === "online";

    if (matchInProgress) {
      const confirmed = await showConfirm(t("game.leaveConfirm"));
      if (!confirmed) return;
      socket.emit("leaveMatch");
    }

    applyBottomNavTarget(btn);
  });
});

// ---------- ÜST NAV (TOP NAV) ----------
function applyTopNavTarget(btn) {
  document.querySelectorAll(".top-nav-link").forEach((b) => b.classList.remove("top-nav-link-active"));
  document.querySelectorAll(".bottom-nav-item").forEach((b) => b.classList.remove("active"));
  btn.classList.add("top-nav-link-active");
  const nav = btn.dataset.nav;

  if (nav === "games") { changeScreen("start-screen"); return; }
  if (nav === "leaderboards") { changeScreen("leaderboard-screen"); loadAllLeaderboards(); return; }
  if (nav === "mystats") { changeScreen("mystats-screen"); loadGameHistory(); return; }
  if (nav === "challenges") { changeScreen("challenges-screen"); loadChallenges("daily"); trackEngagementEvent("game_start_challenges"); return; }
}

document.querySelectorAll(".top-nav-link").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const activeScreen = document.querySelector(".screen.active")?.id;
    const matchInProgress = activeScreen === "game-screen" && gameMode === "online";

    if (matchInProgress) {
      const confirmed = await showConfirm(t("game.leaveConfirm"));
      if (!confirmed) return;
      socket.emit("leaveMatch");
    }

    applyTopNavTarget(btn);
  });
});



// BAŞLANGIÇ TETİKLEMESİ
loadData();

// PWA Service Worker registration
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js")
      .then(reg => {
        console.log("✅ SW registered:", reg.scope);
      })
      .catch(err => console.warn("⚠️ SW registration failed:", err));
  });
}

// "Get the App" install prompt
let deferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = document.getElementById("account-get-app-btn");
  if (btn) btn.style.display = "block"; // Show button when installable (overrides CSS display:none) (CSS default hides it)
});

const getAppBtn = document.getElementById("account-get-app-btn");
if (getAppBtn) {
  getAppBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) {
      // Already installed or not supported; open app settings instead
      if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
        alert("App already installed!");
      } else {
        alert("Install not available on this browser/device.");
      }
      return;
    }
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === "accepted") {
      console.log("✅ User accepted install");
    }
    deferredInstallPrompt = null;
    getAppBtn.style.display = "none";
  });
}
