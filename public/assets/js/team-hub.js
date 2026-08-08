// ==========================================
// team-hub.js — Phase 2
// Team-Specific Fan Hub: dynamic theming + LOLdle-style "Who Am I?" mode.
//
// Data sources:
//   - data/teams.json        -> team list (id, abbr, name) — used for header/theme/journey labels
//   - data/team-brand.json   -> per-team colors + slug
//   - backend API            -> player data queried server-side, on demand:
//        GET .../api/players/team/:abbr   (team-specific "Who Am I?" pool)
//        GET .../api/players/search?q=    (global autocomplete and guesses)
//
// NOTE: the ~5 MB master-players.json is now stored ONLY on the Node backend
// (server/data/) and is never bulk-downloaded to the browser. The team hub
// fetches a small per-team target pool, while guesses are searched globally on
// demand so any NBA player can be used as a LoLdle-style comparison guess.
// ==========================================

(function() {
"use strict";

const LOGO_BASE_URL = "https://cdn.nba.com/logos/nba";
const MAX_SUGGESTIONS = 8;
const PLAYERS_API_URL = "https://nba-game-backend-u3a6.onrender.com";

// LoLdle-style attribute columns shown for each guess row.
const GUESS_COLUMNS = ["player", "position", "height", "country", "college", "draft", "ppg", "rpg", "apg", "awards"];

let teamsData = [];
let whoamiPlayers = [];
let brandMap = {};
let currentTeam = null;
let currentDifficulty = null; // "easy" | "all"
let currentPool = [];
let currentTarget = null;
let lastTargetName = null;
let wrongAttempts = 0;
let easyCoreDeck = [];
let easyExtendedDeck = [];
let easyDeckPhase = "core";
let activeSuggestionIndex = -1;
let activeHintTab = "career";
let suggestionTimer = null;
let suggestionRequestId = 0;
let globalGuessResults = [];

// Aynı Turkish-aware normalize helper as script.js, so guesses match
// the same way they do everywhere else in the app.
function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/ı/g, "i").replace(/i̇/g, "i")
    .replace(/ş/g, "s").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = String(str ?? "");
  return div.innerHTML;
}

function isSafeHeadshotUrl(url) {
  if (typeof url !== "string" || !url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function getInitials(displayName) {
  const ascii = String(displayName || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim();
  const parts = ascii.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (ascii.replace(/\s+/g, "").slice(0, 2) || "??").toUpperCase();
}

function hexToRgba(hex, alpha) {
  const clean = String(hex || "").replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(255, 90, 31, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function teamNameByAbbr(abbr) {
  const match = teamsData.find((t) => t.abbr === abbr);
  return match ? match.name : abbr;
}

async function loadData() {
  // Only load small, static metadata from the public folder.
  // Player data is now fetched on-demand from the backend API.
  const [teamsRes, brandRes] = await Promise.all([
    fetch("/data/teams.json"),
    fetch("/data/team-brand.json")
  ]);
  if (!teamsRes.ok || !brandRes.ok) {
    throw new Error("Team hub data request failed");
  }
  teamsData = await teamsRes.json();
  brandMap = await brandRes.json();
}

async function loadTeamPool(teamAbbr) {
  // Fetch team-specific players from the server-side API (lightweight, ~26 KB gzipped)
  const res = await fetch(`${PLAYERS_API_URL}/api/players/team/${teamAbbr}`);
  if (!res.ok) {
    throw new Error(`Failed to load team pool for ${teamAbbr}`);
  }
  whoamiPlayers = await res.json();
  console.log(`✅ Loaded ${whoamiPlayers.length} players for ${teamAbbr} from API`);
}

function resolveTeamFromUrl() {
  // Static pre-rendered pages (generate-team-pages.js) stamp the resolved
  // team directly on <body data-team-abbr="LAL">, so we trust that first —
  // it's exact and avoids any slug-matching ambiguity.
  const bodyAbbr = document.body.getAttribute("data-team-abbr");
  if (bodyAbbr) {
    const byAbbr = teamsData.find((t) => t.abbr === bodyAbbr);
    if (byAbbr) return byAbbr;
  }

  const slug = window.location.pathname.replace(/^\/+|\/+$/g, "").toLowerCase().trim();
  if (!slug) return null;
  const normalizedSlug = slug;
  const abbr = Object.keys(brandMap).find((a) => brandMap[a].slug === normalizedSlug);
  if (!abbr) return null;
  return teamsData.find((t) => t.abbr === abbr) || null;
}

function applyTeamTheme(team) {
  const brand = brandMap[team.abbr];
  if (!brand) return;
  const root = document.documentElement;
  root.style.setProperty("--team-primary", brand.primary);
  root.style.setProperty("--team-secondary", brand.secondary);
  root.style.setProperty("--team-primary-glow", hexToRgba(brand.primary, 0.45));
}

function renderTeamHeader(team) {
  const logo = document.getElementById("team-hub-logo");
  const nameEl = document.getElementById("team-hub-name");
  const abbrEl = document.getElementById("team-hub-abbr");

  logo.src = `${LOGO_BASE_URL}/${team.id}/global/L/logo.svg`;
  logo.alt = team.name;
  logo.hidden = false;

  nameEl.textContent = team.name;

  abbrEl.textContent = team.abbr;
  abbrEl.hidden = false;

  document.title = `${team.name} Fan Hub | hoopknowledge.com`;

  const slug = window.location.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
  const pageUrl = `https://hoopknowledge.com/${slug}`;
  const pageDescription = `Guess the mystery ${team.name} player from their career journey on hoopknowledge.com.`;
  const ogImageUrl = `https://hoopknowledge.com/assets/og/${slug}.png`;

  const setMetaTag = (attrName, attrValue, content) => {
    let el = document.querySelector(`meta[${attrName}="${attrValue}"]`);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attrName, attrValue);
      document.head.appendChild(el);
    }
    el.setAttribute("content", content);
  };

  setMetaTag("name", "description", pageDescription);
  setMetaTag("property", "og:title", `${team.name} Fan Hub | hoopknowledge.com`);
  setMetaTag("property", "og:description", pageDescription);
  setMetaTag("property", "og:url", pageUrl);
  setMetaTag("property", "og:image", ogImageUrl);
  setMetaTag("property", "og:type", "website");
  setMetaTag("property", "og:site_name", "hoopknowledge.com");
  setMetaTag("name", "twitter:card", "summary_large_image");
  setMetaTag("name", "twitter:title", `${team.name} Fan Hub | hoopknowledge.com`);
  setMetaTag("name", "twitter:description", pageDescription);

  let canonicalEl = document.querySelector('link[rel="canonical"]');
  if (!canonicalEl) {
    canonicalEl = document.createElement("link");
    canonicalEl.setAttribute("rel", "canonical");
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.setAttribute("href", pageUrl);

  const jsonLdEl = document.createElement("script");
  jsonLdEl.type = "application/ld+json";
  jsonLdEl.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Game",
    "name": `${team.name} Fan Hub – Who Am I?`,
    "url": pageUrl,
    "description": pageDescription,
    "isPartOf": { "@type": "WebSite", "name": "hoopknowledge.com", "url": "https://hoopknowledge.com/" }
  });
  document.head.appendChild(jsonLdEl);

  const subtitleEl = document.getElementById("who-am-i-subtitle");
  if (subtitleEl && typeof t === "function") {
    subtitleEl.textContent = t("teamHub.whoAmI.subtitle", { team: team.name });
  }
}

// ---------- Difficulty filtering (runs on already-loaded team pool) ----------
// Easy is deliberately editorial rather than stat-based. Awards, rings, or a
// high PPG do not automatically make a player a broadly recognisable answer.
// Keep this list to household-name legends and currently popular NBA players.
const EASY_CORE_PLAYER_NAMES = new Set([
  "George Mikan", "Bob Cousy", "Bill Russell", "Wilt Chamberlain", "Jerry West",
  "Oscar Robertson", "Elgin Baylor", "John Havlicek", "Walt Frazier", "Pete Maravich",
  "Kareem Abdul-Jabbar", "Julius Erving", "Moses Malone", "Larry Bird", "Magic Johnson",
  "Isiah Thomas", "Hakeem Olajuwon", "Charles Barkley", "Karl Malone", "John Stockton",
  "David Robinson", "Patrick Ewing", "Dominique Wilkins", "Clyde Drexler", "Reggie Miller",
  "Michael Jordan", "Scottie Pippen", "Dennis Rodman", "Shaquille O'Neal", "Kobe Bryant",
  "Allen Iverson", "Vince Carter", "Tracy McGrady", "Jason Kidd", "Ray Allen",
  "Paul Pierce", "Kevin Garnett", "Tim Duncan", "Dirk Nowitzki", "Steve Nash",
  "Dwyane Wade", "Chris Bosh", "Carmelo Anthony", "Dwight Howard", "Blake Griffin",
  "Derrick Rose", "LeBron James", "Stephen Curry", "Kevin Durant", "Russell Westbrook",
  "James Harden", "Chris Paul", "Klay Thompson", "Draymond Green", "Kyrie Irving",
  "Kawhi Leonard", "Paul George", "Damian Lillard", "Jimmy Butler", "Giannis Antetokounmpo",
  "Nikola Jokic", "Joel Embiid", "Luka Doncic", "Jayson Tatum", "Jaylen Brown",
  "Donovan Mitchell", "Devin Booker", "Trae Young", "Ja Morant", "Zion Williamson",
  "LaMelo Ball", "Anthony Edwards", "Shai Gilgeous-Alexander", "Tyrese Haliburton",
  "Jalen Brunson", "De'Aaron Fox", "Victor Wembanyama", "Paolo Banchero",
  "Chet Holmgren", "Anthony Davis", "Rudy Gobert", "Karl-Anthony Towns",
  "Victor Oladipo"
]);

// Easy+ only begins after every Core player for the current team was shown.
// These are still recognisable players, but not as universally known as Core.
const EASY_EXTENDED_PLAYER_NAMES = new Set([
  "Muggsy Bogues", "Alonzo Mourning", "Kemba Walker", "Jamal Murray", "Dikembe Mutombo",
  "Alex English", "Pau Gasol", "Marc Gasol", "Zach Randolph", "Mike Conley",
  "Chris Webber", "Peja Stojakovic", "Mike Bibby", "DeMarcus Cousins", "Kevin Love",
  "Jamal Crawford", "Chauncey Billups", "Ben Wallace", "Richard Hamilton", "Rasheed Wallace",
  "Grant Hill", "Anfernee Hardaway", "Amar'e Stoudemire", "Shawn Kemp",
  "Gary Payton", "Kevin Johnson", "Mark Price", "Brad Daugherty", "Manu Ginobili",
  "Tony Parker", "Yao Ming", "Brandon Roy", "CJ McCollum", "Rudy Gay",
  "LaMarcus Aldridge", "DeMar DeRozan", "Pascal Siakam", "Kyle Lowry", "Paul Millsap",
  "John Wall", "Gilbert Arenas", "Rajon Rondo",
  "Khris Middleton", "Jrue Holiday", "Darius Garland", "Evan Mobley",
  "Tyrese Maxey", "Mikal Bridges", "Jalen Williams", "Franz Wagner", "Jaren Jackson Jr.",
  "Desmond Bane", "Scottie Barnes", "Cade Cunningham"
]);

function hasEasyName(player, names) {
  return names.has(player?.display_name || player?.name);
}

function shufflePlayers(players) {
  const shuffled = [...players];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function buildEasyDecks(pool) {
  const validPool = pool.filter((player) => isValidPlayerName(player.display_name || player.name));
  easyCoreDeck = shufflePlayers(validPool.filter((player) => hasEasyName(player, EASY_CORE_PLAYER_NAMES)));
  easyExtendedDeck = shufflePlayers(validPool.filter((player) =>
    !hasEasyName(player, EASY_CORE_PLAYER_NAMES) && hasEasyName(player, EASY_EXTENDED_PLAYER_NAMES)
  ));
  easyDeckPhase = "core";
}

function updateEasyDeckNotice(message = "") {
  const notice = document.getElementById("easy-deck-notice");
  if (!notice) return;
  notice.textContent = message;
  notice.hidden = !message;
}

function takeNextFromDeck(deck) {
  if (deck.length <= 1 || deck[0].display_name !== lastTargetName) return deck.shift() || null;
  const first = deck.shift();
  deck.push(first);
  return deck.shift() || null;
}

function pickEasyTarget() {
  let target = takeNextFromDeck(easyCoreDeck);
  if (target) {
    updateEasyDeckNotice(`Easy Core · ${easyCoreDeck.length} player${easyCoreDeck.length === 1 ? "" : "s"} remaining`);
    return target;
  }

  target = takeNextFromDeck(easyExtendedDeck);
  if (target) {
    if (easyDeckPhase !== "extended") {
      easyDeckPhase = "extended";
      updateEasyDeckNotice("Easy Core complete · Easy+ players unlocked");
    } else {
      updateEasyDeckNotice(`Easy+ · ${easyExtendedDeck.length} player${easyExtendedDeck.length === 1 ? "" : "s"} remaining`);
    }
    return target;
  }

  buildEasyDecks(currentPool);
  easyDeckPhase = "restart";
  target = takeNextFromDeck(easyCoreDeck) || takeNextFromDeck(easyExtendedDeck);
  updateEasyDeckNotice("Easy pool complete · deck reshuffled");
  return target;
}

function applyDifficulty(pool, difficulty) {
  if (difficulty === "easy") {
    return pool.filter((player) =>
      hasEasyName(player, EASY_CORE_PLAYER_NAMES) || hasEasyName(player, EASY_EXTENDED_PLAYER_NAMES)
    );
  }
  return pool; // "all" -> Hard mode: easy + medium + hard pool, all players randomly
}

function isValidPlayerName(name) {
  const s = String(name || "").trim();
  if (!s || s.length > 60) return false;
  // Reject anything that looks like injected code/markup rather than a person's name.
  if (/[{}();<>]|function\s*\(/.test(s)) return false;
  return true;
}

function pickTarget(pool) {
  const safePool = pool.filter((p) => isValidPlayerName(p.display_name));
  const usablePool = safePool.length ? safePool : pool;
  if (usablePool.length === 1) return usablePool[0];
  let candidate;
  do {
    candidate = usablePool[Math.floor(Math.random() * usablePool.length)];
  } while (candidate.display_name === lastTargetName);
  return candidate;
}

// ---------- Difficulty select screen ----------

function renderDifficultyScreen() {
  const card = document.getElementById("mystery-card");
  card.innerHTML = `
    <div id="mystery-difficulty-screen" class="mystery-difficulty-screen">
      <div class="mystery-name" style="margin-bottom:18px;">
        ${typeof t === "function" ? t("teamHub.whoAmI.chooseDifficulty") : "Choose Difficulty"}
      </div>
      <div class="mystery-difficulty-options">
        <button type="button" class="btn btn-primary mystery-difficulty-btn" data-difficulty="easy">
          ${typeof t === "function" ? t("teamHub.whoAmI.easy") : "Easy"}
        </button>
        <button type="button" class="btn btn-primary mystery-difficulty-btn" data-difficulty="all">
          ${typeof t === "function" ? t("teamHub.whoAmI.hard") : "Hard"}
        </button>
      </div>
    </div>
  `;

  card.querySelectorAll(".mystery-difficulty-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectDifficulty(btn.getAttribute("data-difficulty"));
    });
  });
}

function selectDifficulty(difficulty) {
  currentDifficulty = difficulty;
  currentPool = applyDifficulty(whoamiPlayers, difficulty);

  if (currentPool.length === 0) {
    showEmptyState();
    return;
  }

  if (difficulty === "easy") buildEasyDecks(currentPool);
  renderGameScreen();
  startNewRound();
}

// ---------- Game screen (rebuilds the mystery-card markup after difficulty pick) ----------

function isHintUnlocked(tab) {
  if (tab === "career") return wrongAttempts >= 1;
  if (tab === "accolades") return wrongAttempts >= 3;
  if (tab === "photo") return wrongAttempts >= 5;
  return false;
}

function resetHintState() {
  activeHintTab = null;
}

function getPlayerTeamStintsYears(player, teamAbbr) {
  if (!Array.isArray(player?.career_stints)) return "";
  const matching = player.career_stints.filter((s) => s.team === teamAbbr);
  if (!matching.length) return "";
  return matching.map((s) => s.years).join(" & ");
}

function renderTopStintHeader(player) {
  const container = document.getElementById("mystery-stint-years");
  if (!container || !player) return;
  const yearsText = getPlayerTeamStintsYears(player, currentTeam ? currentTeam.abbr : "");
  const teamName = currentTeam ? currentTeam.name : "";
  const teamId = currentTeam ? currentTeam.id : "";
  const logoUrl = `${LOGO_BASE_URL}/${teamId}/global/L/logo.svg`;
  const periodLabel = typeof t === "function" ? t("teamHub.whoAmI.stintYearsLabel", { team: teamName }) : `${teamName} DÖNEMİ`;

  container.innerHTML = `
    <div class="stint-hero-header">
      <div class="stint-hero-title-row">
        <span class="stint-hero-line"></span>
        <img src="${logoUrl}" class="stint-hero-logo" alt="${escapeHtml(teamName)}">
        <span class="stint-hero-team-title">${escapeHtml(periodLabel.toUpperCase())}</span>
        <img src="${logoUrl}" class="stint-hero-logo" alt="${escapeHtml(teamName)}">
        <span class="stint-hero-line"></span>
      </div>
      <div class="stint-hero-years-big">${escapeHtml(yearsText || "—")}</div>
    </div>
  `;
}

function renderActiveHintContent(tab = activeHintTab) {
  if (!currentTarget || !tab) return "";

  if (tab === "career") {
    const title = typeof t === "function" ? t("teamHub.whoAmI.hint.careerTitle") : "TÜM KARİYER YOLU";
    let journeyBadgesHtml = "";
    if (Array.isArray(currentTarget.career_stints)) {
      journeyBadgesHtml = currentTarget.career_stints.map((stint, idx) => {
        const arrow = idx > 0 ? '<span class="journey-arrow">➔</span>' : '';
        const isCurrent = stint.team === (currentTeam ? currentTeam.abbr : "");
        const teamName = teamNameByAbbr(stint.team);
        return `${arrow}<span class="journey-badge${isCurrent ? ' is-current-team' : ''}">${escapeHtml(teamName)}</span>`;
      }).join(" ");
    }
    return `
      <div class="hint-content-panel">
        <div class="hint-panel-header"><i data-lucide="route" class="hint-icon-inline"></i> ${escapeHtml(title.toUpperCase())}</div>
        <div class="journey-badge-row">${journeyBadgesHtml}</div>
      </div>
    `;
  }

  if (tab === "accolades") {
    const title = typeof t === "function" ? t("teamHub.whoAmI.hint.accoladesTitle") : "Championships & Awards";
    const awards = currentTarget.awards || {};
    const accoladeItems = [];

    if (awards.championships && awards.championships > 0) {
      accoladeItems.push(`<div class="accolade-chip is-champ"><i data-lucide="trophy" class="chip-icon"></i> ${awards.championships}x Champion</div>`);
    } else {
      accoladeItems.push(`<div class="accolade-chip is-none"><i data-lucide="trophy" class="chip-icon"></i> 0x Champion</div>`);
    }

    if (awards.mvp_count && awards.mvp_count > 0) {
      accoladeItems.push(`<div class="accolade-chip is-mvp"><i data-lucide="award" class="chip-icon"></i> ${awards.mvp_count}x MVP</div>`);
    }

    if (awards.is_nba_75_legend) {
      accoladeItems.push(`<div class="accolade-chip is-legend"><i data-lucide="star" class="chip-icon"></i> NBA 75th Anniversary Team</div>`);
    }

    return `
      <div class="hint-content-panel">
        <div class="hint-panel-header"><i data-lucide="trophy" class="hint-icon-inline"></i> ${escapeHtml(title.toUpperCase())}</div>
        <div class="accolade-chips-row">${accoladeItems.join("")}</div>
      </div>
    `;
  }

  if (tab === "photo") {
    const title = typeof t === "function" ? t("teamHub.whoAmI.hint.photoTitle") : "Blurred Headshot Photo";
    const headshot = currentTarget.media && currentTarget.media.headshot_url;
    let photoHtml = "";
    if (isSafeHeadshotUrl(headshot)) {
      photoHtml = `<img src="${escapeHtml(headshot)}" class="blurred-headshot-img" alt="Player silhouette">`;
    } else {
      photoHtml = `<div class="blurred-initials-avatar">${escapeHtml(getInitials(currentTarget.display_name))}</div>`;
    }

    return `
      <div class="hint-content-panel">
        <div class="hint-panel-header"><i data-lucide="image" class="hint-icon-inline"></i> ${escapeHtml(title.toUpperCase())}</div>
        <div class="blurred-photo-box">
          ${photoHtml}
        </div>
      </div>
    `;
  }

  return "";
}

function openHintModal(tab) {
  activeHintTab = tab;
  const overlay = document.getElementById("hint-modal-overlay");
  const titleEl = document.getElementById("hint-modal-title");
  const bodyEl = document.getElementById("hint-modal-body");
  if (!overlay || !bodyEl) return;

  const titles = {
    career: typeof t === "function" ? t("teamHub.whoAmI.hint.careerTab") : "Kariyer Yolu",
    accolades: typeof t === "function" ? t("teamHub.whoAmI.hint.accoladesTab") : "Ödüller & Başarılar",
    photo: typeof t === "function" ? t("teamHub.whoAmI.hint.photoTab") : "Blurlu Fotoğraf"
  };

  if (titleEl) titleEl.textContent = titles[tab] || "İpucu";
  bodyEl.innerHTML = renderActiveHintContent(tab);

  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }

  overlay.hidden = false;
  overlay.classList.add("active");
  overlay.classList.add("is-visible");
}

function closeHintModal() {
  const overlay = document.getElementById("hint-modal-overlay");
  if (!overlay) return;
  overlay.classList.remove("active");
  overlay.classList.remove("is-visible");
  overlay.hidden = true;
}

function setupHintModalEvents() {
  const closeBtn = document.getElementById("close-hint-modal-btn");
  const okBtn = document.getElementById("hint-modal-ok-btn");
  const overlay = document.getElementById("hint-modal-overlay");

  if (closeBtn) closeBtn.onclick = closeHintModal;
  if (okBtn) okBtn.onclick = closeHintModal;
  if (overlay) {
    overlay.onclick = (e) => {
      if (e.target === overlay) closeHintModal();
    };
  }
}

function showLockToast(neededGuesses) {
  let toastEl = document.getElementById("hint-lock-toast");
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.id = "hint-lock-toast";
    toastEl.className = "hint-lock-toast";
    document.body.appendChild(toastEl);
  }
  const msg = typeof t === "function"
    ? t("teamHub.whoAmI.hint.lockedTabMsg", { count: neededGuesses })
    : `${neededGuesses} yanlış tahminden sonra açılır!`;

  toastEl.textContent = msg;
  toastEl.classList.add("is-visible");
  clearTimeout(toastEl._timer);
  toastEl._timer = setTimeout(() => {
    toastEl.classList.remove("is-visible");
  }, 2200);
}

function checkGiveUpVisibility() {
  const giveUpBtn = document.getElementById("mystery-giveup-btn");
  if (!giveUpBtn) return;
  // Give Up unlocks ONLY after 6 wrong attempts
  const canGiveUp = wrongAttempts >= 6;
  if (canGiveUp) {
    giveUpBtn.style.display = "inline-flex";
  } else {
    giveUpBtn.style.display = "none";
  }
}

function renderHintSection() {
  const tabsContainer = document.getElementById("mystery-hint-tabs");
  if (!currentTarget) return;

  const isCareerUnlocked = isHintUnlocked("career");
  const isAccoladesUnlocked = isHintUnlocked("accolades");
  const isPhotoUnlocked = isHintUnlocked("photo");

  const careerLabel = isCareerUnlocked
    ? (typeof t === "function" ? t("teamHub.whoAmI.hint.unlocked") : "AÇILDI")
    : (typeof t === "function" ? t("teamHub.whoAmI.hint.unlocksAt", { count: 1 }) : "1 DENEMEDE");

  const accoladesLabel = isAccoladesUnlocked
    ? (typeof t === "function" ? t("teamHub.whoAmI.hint.unlocked") : "AÇILDI")
    : (typeof t === "function" ? t("teamHub.whoAmI.hint.unlocksAt", { count: 3 }) : "3 DENEMEDE");

  const photoLabel = isPhotoUnlocked
    ? (typeof t === "function" ? t("teamHub.whoAmI.hint.unlocked") : "AÇILDI")
    : (typeof t === "function" ? t("teamHub.whoAmI.hint.unlocksAt", { count: 5 }) : "5 DENEMEDE");

  if (tabsContainer) {
    tabsContainer.innerHTML = `
      <div class="hint-nav-tabs">
        <button type="button" class="hint-tab-btn ${activeHintTab === 'career' ? 'is-active' : ''} ${isCareerUnlocked ? 'is-unlocked' : 'is-locked'}" data-tab="career">
          <div class="hint-tab-icon-ring">
            <i data-lucide="route" class="hint-tab-lucide"></i>
            ${!isCareerUnlocked ? '<span class="hint-lock-overlay"><i data-lucide="lock" class="hint-lock-icon"></i></span>' : ''}
          </div>
          <div class="hint-tab-title">${typeof t === "function" ? t("teamHub.whoAmI.hint.careerTab") : "Kariyer Yolu"}</div>
          <div class="hint-tab-badge">${careerLabel}</div>
        </button>

        <button type="button" class="hint-tab-btn ${activeHintTab === 'accolades' ? 'is-active' : ''} ${isAccoladesUnlocked ? 'is-unlocked' : 'is-locked'}" data-tab="accolades">
          <div class="hint-tab-icon-ring">
            <i data-lucide="trophy" class="hint-tab-lucide"></i>
            ${!isAccoladesUnlocked ? '<span class="hint-lock-overlay"><i data-lucide="lock" class="hint-lock-icon"></i></span>' : ''}
          </div>
          <div class="hint-tab-title">${typeof t === "function" ? t("teamHub.whoAmI.hint.accoladesTab") : "Ödüller & Başarılar"}</div>
          <div class="hint-tab-badge">${accoladesLabel}</div>
        </button>

        <button type="button" class="hint-tab-btn ${activeHintTab === 'photo' ? 'is-active' : ''} ${isPhotoUnlocked ? 'is-unlocked' : 'is-locked'}" data-tab="photo">
          <div class="hint-tab-icon-ring">
            <i data-lucide="image" class="hint-tab-lucide"></i>
            ${!isPhotoUnlocked ? '<span class="hint-lock-overlay"><i data-lucide="lock" class="hint-lock-icon"></i></span>' : ''}
          </div>
          <div class="hint-tab-title">${typeof t === "function" ? t("teamHub.whoAmI.hint.photoTab") : "Blurlu Fotoğraf"}</div>
          <div class="hint-tab-badge">${photoLabel}</div>
        </button>
      </div>
    `;

    tabsContainer.querySelectorAll(".hint-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-tab");
        if (!isHintUnlocked(tab)) {
          btn.classList.remove("is-shaking-lock");
          void btn.offsetWidth;
          btn.classList.add("is-shaking-lock");
          const needed = tab === "career" ? 1 : tab === "accolades" ? 3 : 5;
          showLockToast(needed);
          return;
        }
        openHintModal(tab);
      });
    });
  }

  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }

  checkGiveUpVisibility();
}


function renderGameScreen() {
  const card = document.getElementById("mystery-card");
  card.innerHTML = `
    <div id="mystery-hint-tabs" class="mystery-hint-tabs"></div>
    <div id="mystery-stint-years" class="mystery-stint-years"></div>
    <div id="easy-deck-notice" class="easy-deck-notice" hidden></div>

    <div id="mystery-guess-row" class="mystery-guess-row">
      <input
        id="mystery-guess-input"
        class="mystery-guess-input"
        type="text"
        autocomplete="off"
        placeholder="${typeof t === "function" ? t("teamHub.whoAmI.inputPlaceholder") : "Bir oyuncu adı yaz…"}"
      >
      <ul id="mystery-suggestions" class="mystery-suggestions"></ul>
    </div>

    <div id="guess-board" class="guess-board">
      <div id="guess-grid-headers" class="guess-grid-headers" hidden></div>
      <div id="guess-history" class="guess-history"></div>
    </div>

    <div id="mystery-name" class="mystery-name"></div>
    <div id="mystery-success" class="mystery-success" hidden>${
      typeof t === "function" ? t("teamHub.whoAmI.success") : "Mastermind! You guessed it! 🏀"
    }</div>

    <div class="mystery-actions-row">
      <div id="mystery-attempts" class="mystery-attempts"></div>
      <button id="mystery-giveup-btn" type="button" class="btn btn-secondary mystery-giveup-btn" style="display:none;">
        ${typeof t === "function" ? t("teamHub.whoAmI.giveUpBtn") : "🏳️ Give Up"}
      </button>
    </div>

    <button id="mystery-next-btn" class="btn btn-primary mystery-next-btn" style="display:none;">
      ${typeof t === "function" ? t("teamHub.whoAmI.nextBtn") : "Next Player"}
    </button>
  `;

  const input = document.getElementById("mystery-guess-input");
  input.addEventListener("input", () => {
    clearTimeout(suggestionTimer);
    suggestionTimer = setTimeout(() => renderSuggestions(input.value), 180);
  });
  input.addEventListener("keydown", (e) => {
    const list = document.getElementById("mystery-suggestions");
    const hasSuggestions = list.classList.contains("is-open") && list.querySelectorAll("li").length > 0;

    if ((e.key === "Tab" || e.key === "ArrowDown") && hasSuggestions) {
      e.preventDefault();
      setActiveSuggestion(activeSuggestionIndex + 1);
      return;
    }
    if (e.key === "ArrowUp" && hasSuggestions) {
      e.preventDefault();
      setActiveSuggestion(activeSuggestionIndex - 1);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      checkGuess(input.value);
      return;
    }
    if (e.key === "Escape") closeSuggestions();
  });

  document.getElementById("mystery-giveup-btn").addEventListener("click", giveUpRound);
  document.getElementById("mystery-next-btn").addEventListener("click", startNewRound);
  setupHintModalEvents();
}

// Kept for inline integrations that may still call the legacy renderer.
// eslint-disable-next-line no-unused-vars
function renderJourney(player) {
  // Retained for compatibility — career journey is now rendered inside the Career Path hint tab.
  const journeyEl = document.getElementById("mystery-journey");
  if (!journeyEl) return;
  journeyEl.innerHTML = "";
  if (!Array.isArray(player?.career_stints)) return;
  player.career_stints.forEach((stint, idx) => {
    if (idx > 0) {
      const arrow = document.createElement("span");
      arrow.className = "journey-arrow";
      arrow.textContent = "➔";
      journeyEl.appendChild(arrow);
    }
    const badge = document.createElement("span");
    badge.className = "journey-badge" + (stint.team === (currentTeam ? currentTeam.abbr : "") ? " is-current-team" : "");
    badge.textContent = teamNameByAbbr(stint.team);
    journeyEl.appendChild(badge);
  });
}

function resetGuessState() {
  wrongAttempts = 0;
  resetHintState();
  const input = document.getElementById("mystery-guess-input");
  const successEl = document.getElementById("mystery-success");
  const nameEl = document.getElementById("mystery-name");
  const nextBtn = document.getElementById("mystery-next-btn");
  const guessRow = document.getElementById("mystery-guess-row");
  const attemptsEl = document.getElementById("mystery-attempts");
  const historyEl = document.getElementById("guess-history");
  const headersEl = document.getElementById("guess-grid-headers");
  const giveUpBtn = document.getElementById("mystery-giveup-btn");

  input.value = "";
  input.disabled = false;
  successEl.hidden = true;
  successEl.classList.remove("is-gaveup");
  nameEl.textContent = "";
  nextBtn.style.display = "none";
  guessRow.style.display = "flex";
  if (giveUpBtn) giveUpBtn.style.display = "none";
  attemptsEl.textContent = "";
  if (historyEl) historyEl.innerHTML = "";
  if (headersEl) {
    headersEl.innerHTML = "";
    headersEl.hidden = true;
  }
  globalGuessResults = [];
  suggestionRequestId += 1;
  closeSuggestions();
}

function startNewRound() {
  currentTarget = currentDifficulty === "easy" ? pickEasyTarget() : pickTarget(currentPool);
  if (!currentTarget) {
    showEmptyState();
    return;
  }
  lastTargetName = currentTarget.display_name;
  resetGuessState();
  renderTopStintHeader(currentTarget);
  renderHintSection();
  document.getElementById("mystery-guess-input").focus();
}

function closeSuggestions() {
  const list = document.getElementById("mystery-suggestions");
  if (!list) return;
  list.innerHTML = "";
  list.classList.remove("is-open");
  activeSuggestionIndex = -1;
}

async function renderSuggestions(query) {
  const list = document.getElementById("mystery-suggestions");
  const searchQuery = String(query || "").trim();
  if (!searchQuery) {
    closeSuggestions();
    return;
  }

  const requestId = ++suggestionRequestId;
  try {
    const res = await fetch(
      `${PLAYERS_API_URL}/api/players/search?q=${encodeURIComponent(searchQuery)}&limit=${MAX_SUGGESTIONS}`
    );
    if (!res.ok) throw new Error("player_search_failed");
    const matches = await res.json();
    if (requestId !== suggestionRequestId) return;

    globalGuessResults = Array.isArray(matches) ? matches : [];
    if (globalGuessResults.length === 0) {
      closeSuggestions();
      return;
    }

    list.innerHTML = globalGuessResults
      .map((p) => `<li data-name="${escapeHtml(p.display_name)}">${escapeHtml(p.display_name)}</li>`)
      .join("");
    list.classList.add("is-open");
    activeSuggestionIndex = -1;

    list.querySelectorAll("li").forEach((li) => {
      li.addEventListener("click", () => {
        document.getElementById("mystery-guess-input").value = li.dataset.name;
        closeSuggestions();
        checkGuess(li.dataset.name);
      });
    });
  } catch (err) {
    if (requestId === suggestionRequestId) {
      console.warn("Global player search failed:", err);
      closeSuggestions();
    }
  }
}

function setActiveSuggestion(index) {
  const list = document.getElementById("mystery-suggestions");
  const items = list.querySelectorAll("li");
  if (items.length === 0) return;

  activeSuggestionIndex = ((index % items.length) + items.length) % items.length;

  items.forEach((li, i) => {
    li.classList.toggle("is-active", i === activeSuggestionIndex);
  });

  const activeLi = items[activeSuggestionIndex];
  activeLi.scrollIntoView({ block: "nearest" });

  const input = document.getElementById("mystery-guess-input");
  input.value = activeLi.dataset.name;
}

// ---------- Attribute comparison (LoLdle-style) ----------

function columnLabel(key) {
  const labelKey = `teamHub.whoAmI.columns.${key}`;
  const fallbacks = {
    player: "Player",
    position: "Position",
    height: "Height",
    country: "Country",
    college: "College",
    draft: "Draft",
    ppg: "PPG",
    rpg: "RPG",
    apg: "APG",
    awards: "Awards"
  };
  return typeof t === "function" ? t(labelKey) : fallbacks[key];
}

function parseHeightToInches(heightStr) {
  const match = String(heightStr || "").match(/^(\d+)-(\d+)$/);
  if (!match) return null;
  return Number(match[1]) * 12 + Number(match[2]);
}

function parseDraftYear(draftStr) {
  const match = String(draftStr || "").match(/(\d{4})/);
  return match ? Number(match[1]) : null;
}

function getPositionParts(position) {
  return String(position || "")
    .split("-")
    .map((part) => part.trim())
    .filter(Boolean);
}

function compareExact(guessVal, targetVal) {
  if (!guessVal || !targetVal) return "wrong";
  return normalizeText(guessVal) === normalizeText(targetVal) ? "correct" : "wrong";
}

function comparePosition(guessPos, targetPos) {
  if (!guessPos || !targetPos) return "wrong";
  if (normalizeText(guessPos) === normalizeText(targetPos)) return "correct";
  const guessParts = getPositionParts(guessPos);
  const targetParts = getPositionParts(targetPos);
  return guessParts.some((part) => targetParts.includes(part)) ? "partial" : "wrong";
}

function compareNumeric(guessNum, targetNum) {
  if (guessNum == null || targetNum == null) return { status: "wrong", direction: null };
  if (guessNum === targetNum) return { status: "correct", direction: null };
  return {
    status: "wrong",
    direction: guessNum < targetNum ? "up" : "down"
  };
}

function formatStat(num) {
  return typeof num === "number" ? num.toFixed(1) : "—";
}

function formatDraft(draft) {
  const year = parseDraftYear(draft);
  if (year) return String(year);
  if (/undrafted/i.test(String(draft || ""))) {
    return typeof t === "function" ? t("teamHub.whoAmI.undrafted") : "Undrafted";
  }
  return "—";
}

function awardsSummary(awards) {
  if (awards?.all_star_selected) {
    const count = awards.all_star_count || 1;
    return `${count}x All-Star ⭐`;
  }
  return "0x All-Star";
}

function compareAwards(guessAwards, targetAwards) {
  const gCount = guessAwards?.all_star_selected ? (guessAwards.all_star_count || 1) : 0;
  const tCount = targetAwards?.all_star_selected ? (targetAwards.all_star_count || 1) : 0;

  let status = "wrong";
  if (gCount === tCount) {
    status = "correct";
  } else if (gCount > 0 && tCount > 0) {
    status = "partial";
  }

  let direction = null;
  if (gCount < tCount) {
    direction = "up";
  } else if (gCount > tCount) {
    direction = "down";
  }

  return { status, direction };
}

function compareDraft(guessDraft, targetDraft) {
  const guessUndrafted = /undrafted/i.test(String(guessDraft || ""));
  const targetUndrafted = /undrafted/i.test(String(targetDraft || ""));
  if (guessUndrafted && targetUndrafted) return { status: "correct", direction: null };
  if (guessUndrafted || targetUndrafted) return { status: "wrong", direction: null };
  return compareNumeric(parseDraftYear(guessDraft), parseDraftYear(targetDraft));
}

function compareAttributes(guessPlayer, targetPlayer) {
  const gp = guessPlayer.profile || {};
  const tp = targetPlayer.profile || {};
  const isSamePlayer = guessPlayer.id === targetPlayer.id;

  const heightCmp = compareNumeric(parseHeightToInches(gp.height), parseHeightToInches(tp.height));
  const draftCmp = compareDraft(gp.draft, tp.draft);
  const ppgCmp = compareNumeric(
    typeof gp.stats?.ppg === "number" ? gp.stats.ppg : null,
    typeof tp.stats?.ppg === "number" ? tp.stats.ppg : null
  );
  const rpgCmp = compareNumeric(
    typeof gp.stats?.rpg === "number" ? gp.stats.rpg : null,
    typeof tp.stats?.rpg === "number" ? tp.stats.rpg : null
  );
  const apgCmp = compareNumeric(
    typeof gp.stats?.apg === "number" ? gp.stats.apg : null,
    typeof tp.stats?.apg === "number" ? tp.stats.apg : null
  );
  const awardsCmp = compareAwards(guessPlayer.awards, targetPlayer.awards);

  return {
    player: { status: isSamePlayer ? "correct" : "neutral", value: guessPlayer.display_name, player: guessPlayer },
    position: { status: isSamePlayer ? "correct" : comparePosition(gp.position, tp.position), value: gp.position || "—" },
    height: { status: isSamePlayer ? "correct" : heightCmp.status, value: gp.height || "—", direction: isSamePlayer ? null : heightCmp.direction },
    country: { status: isSamePlayer ? "correct" : compareExact(gp.country, tp.country), value: gp.country || "—" },
    college: { status: isSamePlayer ? "correct" : compareExact(gp.college, tp.college), value: gp.college || "—" },
    draft: { status: isSamePlayer ? "correct" : draftCmp.status, value: formatDraft(gp.draft), direction: isSamePlayer ? null : draftCmp.direction },
    ppg: { status: isSamePlayer ? "correct" : ppgCmp.status, value: formatStat(gp.stats?.ppg), direction: isSamePlayer ? null : ppgCmp.direction },
    rpg: { status: isSamePlayer ? "correct" : rpgCmp.status, value: formatStat(gp.stats?.rpg), direction: isSamePlayer ? null : rpgCmp.direction },
    apg: { status: isSamePlayer ? "correct" : apgCmp.status, value: formatStat(gp.stats?.apg), direction: isSamePlayer ? null : apgCmp.direction },
    awards: { status: isSamePlayer ? "correct" : awardsCmp.status, value: awardsSummary(guessPlayer.awards), direction: isSamePlayer ? null : awardsCmp.direction }
  };
}

function findPlayerByGuess(rawGuess) {
  const guess = normalizeText(rawGuess);
  if (!guess) return null;
  const searchDataset = globalGuessResults;
  return searchDataset.find((player) => {
    if (normalizeText(player.display_name) === guess) return true;
    return Array.isArray(player.aliases) && player.aliases.some((alias) => normalizeText(alias) === guess);
  }) || null;
}

async function fetchPlayerByGuess(rawGuess) {
  const query = String(rawGuess || "").trim();
  if (!query) return null;

  const res = await fetch(
    `${PLAYERS_API_URL}/api/players/search?q=${encodeURIComponent(query)}&limit=${MAX_SUGGESTIONS}`
  );
  if (!res.ok) throw new Error("player_lookup_failed");

  const players = await res.json();
  const normalizedGuess = normalizeText(query);
  return (Array.isArray(players) ? players : []).find((player) => {
    if (normalizeText(player.display_name) === normalizedGuess) return true;
    return Array.isArray(player.aliases) && player.aliases.some((alias) => normalizeText(alias) === normalizedGuess);
  }) || null;
}

function renderGuessHeaders() {
  const headersEl = document.getElementById("guess-grid-headers");
  if (!headersEl || !headersEl.hidden) return;
  headersEl.innerHTML = GUESS_COLUMNS
    .map((key) => `<div class="guess-col-header">${escapeHtml(columnLabel(key))}</div>`)
    .join("");
  headersEl.hidden = false;
}

function renderPlayerTile(player) {
  const headshot = player.media && player.media.headshot_url;
  if (isSafeHeadshotUrl(headshot)) {
    return `<img src="${escapeHtml(headshot)}" alt="">`;
  }
  return `<span class="guess-tile-initials">${escapeHtml(getInitials(player.display_name))}</span>`;
}

function renderGuessTile(key, tile) {
  if (key === "player") {
    const statusClass = tile.status === "neutral" ? "" : ` is-${tile.status}`;
    return `
      <div class="guess-tile guess-tile-player${statusClass}">
        ${renderPlayerTile(tile.player)}
        <span class="guess-player-name">${escapeHtml(tile.value)}</span>
      </div>
    `;
  }

  const statusClass = tile.status === "neutral" ? "" : ` is-${tile.status}`;
  const arrow = tile.direction === "up" ? "↑" : tile.direction === "down" ? "↓" : "";
  return `
    <div class="guess-tile${statusClass}">
      <span class="guess-tile-value">${escapeHtml(tile.value)}</span>
      ${arrow ? `<span class="guess-tile-arrow">${arrow}</span>` : ""}
    </div>
  `;
}

function renderGuessRow(guessPlayer, targetPlayer) {
  renderGuessHeaders();
  const comparison = compareAttributes(guessPlayer, targetPlayer);
  const row = document.createElement("div");
  row.className = "guess-row";
  row.innerHTML = GUESS_COLUMNS.map((key) => renderGuessTile(key, comparison[key])).join("");
  document.getElementById("guess-history").appendChild(row);
  row.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ---------- Guess handling ----------

function revealAnswer(isGaveUp = false) {
  const nameEl = document.getElementById("mystery-name");
  const successEl = document.getElementById("mystery-success");
  const nextBtn = document.getElementById("mystery-next-btn");
  const guessRow = document.getElementById("mystery-guess-row");
  const input = document.getElementById("mystery-guess-input");
  const giveUpBtn = document.getElementById("mystery-giveup-btn");

  nameEl.textContent = currentTarget.display_name;
  renderGuessRow(currentTarget, currentTarget);

  if (isGaveUp) {
    successEl.textContent = typeof t === "function"
      ? t("teamHub.whoAmI.gaveUpMsg", { name: currentTarget.display_name })
      : `The player was ${currentTarget.display_name}! 🏀`;
    successEl.classList.add("is-gaveup");
  } else {
    successEl.textContent = typeof t === "function"
      ? t("teamHub.whoAmI.success")
      : "Mastermind! You guessed it! 🏀";
    successEl.classList.remove("is-gaveup");
  }

  wrongAttempts = 999;
  renderHintSection();

  const blurredImg = document.querySelector(".blurred-headshot-img");
  if (blurredImg) {
    blurredImg.classList.add("is-unblurred");
  }

  successEl.hidden = false;
  guessRow.style.display = "none";
  if (giveUpBtn) giveUpBtn.style.display = "none";
  nextBtn.style.display = "inline-block";
  input.disabled = true;
  closeSuggestions();
}

function giveUpRound() {
  if (!currentTarget) return;
  revealAnswer(true);
}

function playShakeAnimation() {
  const card = document.getElementById("mystery-card");
  card.classList.remove("is-shaking");
  // Force reflow so the animation can restart on consecutive wrong guesses.
  void card.offsetWidth;
  card.classList.add("is-shaking");
}

function updateAttemptsLabel() {
  const attemptsEl = document.getElementById("mystery-attempts");
  if (!attemptsEl) return;
  if (typeof t === "function") {
    attemptsEl.textContent = t("teamHub.whoAmI.attemptsLabel", { count: wrongAttempts });
  } else {
    attemptsEl.textContent = `Attempts: ${wrongAttempts}`;
  }
}

function matchesTarget(rawGuess, target) {
  const guess = normalizeText(rawGuess);
  if (!guess) return false;
  if (guess === normalizeText(target.display_name)) return true;
  if (Array.isArray(target.aliases)) {
    return target.aliases.some((alias) => normalizeText(alias) === guess);
  }
  return false;
}

async function checkGuess(rawGuess) {
  if (!String(rawGuess || "").trim() || !currentTarget) return;

  if (matchesTarget(rawGuess, currentTarget)) {
    revealAnswer();
    return;
  }

  let guessedPlayer = findPlayerByGuess(rawGuess);
  if (!guessedPlayer) {
    try {
      guessedPlayer = await fetchPlayerByGuess(rawGuess);
    } catch (err) {
      console.warn("Global player lookup failed:", err);
    }
  }
  if (!guessedPlayer) {
    playShakeAnimation();
    return;
  }

  wrongAttempts += 1;
  updateAttemptsLabel();
  renderHintSection();
  checkGiveUpVisibility();
  playShakeAnimation();
  renderGuessRow(guessedPlayer, currentTarget);
}


// ---------- Misc states ----------

function showEmptyState() {
  document.getElementById("who-am-i").hidden = true;
  document.getElementById("team-hub-empty").hidden = false;
}

function redirectHome() {
  window.location.href = "/";
}

function redirectToTeams() {
  window.location.href = "/teams";
}

// ---------- Init ----------

async function init() {
  const loadingEl = document.getElementById("team-hub-loading");

  try {
    await loadData();
  } catch (err) {
    console.error("hoopknowledge: team hub data failed to load:", err);
    redirectHome();
    return;
  }

  currentTeam = resolveTeamFromUrl();
  if (!currentTeam) {
    if (typeof t === "function") loadingEl.textContent = t("teamHub.notFound");
    setTimeout(redirectToTeams, 1200);
    return;
  }

  applyTeamTheme(currentTeam);
  renderTeamHeader(currentTeam);

  try {
    await loadTeamPool(currentTeam.abbr);
  } catch (err) {
    console.error("hoopknowledge: failed to load team pool:", err);
  }

  const teamPool = whoamiPlayers;
  loadingEl.hidden = true;

  if (teamPool.length === 0) {
    showEmptyState();
    return;
  }

  document.getElementById("who-am-i").hidden = false;
  renderDifficultyScreen();

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".mystery-guess-row")) closeSuggestions();
  });
}

init();

// Dil değişikliğini dinle — dinamik metinleri güncelle
document.addEventListener("langchange", () => {
  const subtitleEl = document.getElementById("who-am-i-subtitle");
  if (subtitleEl && currentTeam && typeof t === "function") {
    subtitleEl.textContent = t("teamHub.whoAmI.subtitle", { team: currentTeam.name });
  }
  const attemptsEl = document.getElementById("mystery-attempts");
  if (attemptsEl && typeof t === "function" && currentTarget) {
    attemptsEl.textContent = t("teamHub.whoAmI.attemptsLabel", { count: wrongAttempts });
  }
  const headersEl = document.getElementById("guess-grid-headers");
  if (headersEl && !headersEl.hidden && typeof t === "function") {
    headersEl.innerHTML = GUESS_COLUMNS
      .map((key) => `<div class="guess-col-header">${escapeHtml(columnLabel(key))}</div>`)
      .join("");
  }
});

// PWA Service Worker registration (same as script.js) so this page
// works offline/installed too.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js")
      .then((reg) => console.log("✅ SW registered:", reg.scope))
      .catch((err) => console.warn("⚠️ SW registration failed:", err));
  });
}
})();
