// ==========================================
// team-hub.js — Phase 2
// Team-Specific Fan Hub: dynamic theming + LOLdle-style "Who Am I?" mode.
//
// Data sources:
//   - data/teams.json        -> team list (id, abbr, name) — used for header/theme/journey labels
//   - data/team-brand.json   -> per-team colors + slug
//   - data/whoami-players.json -> NEW dedicated dataset for this mode
//        (profile / awards / career_stints / difficulty / aliases / media.headshot_url)
//
// NOTE: whoami-players.json is intentionally a SEPARATE dataset from the
// legacy players.json used by other modes. This is a deliberate short-term
// duplication — see /areas/hoopknowledge.md — to be unified later once the
// richer schema proves out. Do not merge them silently.
// ==========================================

const LOGO_BASE_URL = "https://cdn.nba.com/logos/nba";
const MAX_SUGGESTIONS = 8;

// How many wrong attempts reveal each hint tier. Index = attempt number - 1.
// Tier order matches the spec: position/jersey -> physical -> college/draft
// -> career stats -> awards -> blurred headshot.
const HINT_TIERS = ["basics", "physical", "college", "stats", "awards", "photo"];

let teamsData = [];
let whoamiPlayers = [];
let brandMap = {};
let currentTeam = null;
let currentDifficulty = null; // "easy" | "all"
let currentPool = [];
let currentTarget = null;
let lastTargetName = null;
let wrongAttempts = 0;
let revealedTiers = new Set();
let fuseInstance = null;
let activeSuggestionIndex = -1;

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
  const [teamsRes, brandRes, whoamiRes] = await Promise.all([
    fetch("/data/teams.json"),
    fetch("/data/team-brand.json"),
    fetch("/data/whoami-players.json")
  ]);
  if (!teamsRes.ok || !brandRes.ok || !whoamiRes.ok) {
    throw new Error("Team hub data request failed");
  }
  teamsData = await teamsRes.json();
  brandMap = await brandRes.json();
  whoamiPlayers = await whoamiRes.json();
  if (!Array.isArray(whoamiPlayers) || whoamiPlayers.length === 0) {
    throw new Error("Who Am I player dataset is empty or invalid");
  }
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

// ---------- Pool building (team + difficulty filtering) ----------

function buildTeamPool(team) {
  return whoamiPlayers.filter(
    (p) => Array.isArray(p.career_stints) && p.career_stints.some((s) => s.team === team.abbr)
  );
}

function applyDifficulty(pool, difficulty) {
  if (difficulty === "easy") return pool.filter((p) => p.difficulty === "easy");
  return pool; // "all" -> easy + medium + hard, no filtering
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
  currentPool = applyDifficulty(buildTeamPool(currentTeam), difficulty);

  if (currentPool.length === 0) {
    showEmptyState();
    return;
  }

  renderGameScreen();
  setupFuse(currentPool);
  startNewRound();
}

// ---------- Game screen (rebuilds the mystery-card markup after difficulty pick) ----------

function renderGameScreen() {
  const card = document.getElementById("mystery-card");
  card.innerHTML = `
    <div id="mystery-avatar" class="mystery-avatar">?</div>

    <div id="mystery-journey" class="mystery-journey"></div>

    <div id="mystery-hints" class="mystery-hints"></div>

    <div id="mystery-name" class="mystery-name"></div>
    <div id="mystery-success" class="mystery-success" hidden>${
      typeof t === "function" ? t("teamHub.whoAmI.success") : "Mastermind! You guessed it! 🏀"
    }</div>

    <div id="mystery-guess-row" class="mystery-guess-row">
      <input
        id="mystery-guess-input"
        class="mystery-guess-input"
        type="text"
        autocomplete="off"
        placeholder="${typeof t === "function" ? t("teamHub.whoAmI.inputPlaceholder") : "Type a player name…"}"
      >
      <ul id="mystery-suggestions" class="mystery-suggestions"></ul>
    </div>

    <div id="mystery-attempts" class="mystery-attempts"></div>

    <button id="mystery-next-btn" class="btn btn-primary" style="margin-top:16px; display:none;">
      ${typeof t === "function" ? t("teamHub.whoAmI.nextBtn") : "Next Player"}
    </button>
  `;

  const input = document.getElementById("mystery-guess-input");
  input.addEventListener("input", () => renderSuggestions(input.value));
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

  document.getElementById("mystery-next-btn").addEventListener("click", startNewRound);
}

function renderJourney(player) {
  const journeyEl = document.getElementById("mystery-journey");
  if (!journeyEl) return;
  journeyEl.innerHTML = "";
  player.career_stints.forEach((stint, idx) => {
    if (idx > 0) {
      const arrow = document.createElement("span");
      arrow.className = "journey-arrow";
      arrow.textContent = "➔";
      journeyEl.appendChild(arrow);
    }
    const badge = document.createElement("span");
    badge.className = "journey-badge" + (stint.team === currentTeam.abbr ? " is-current-team" : "");
    badge.textContent = teamNameByAbbr(stint.team);
    journeyEl.appendChild(badge);
  });
}

function setupFuse(pool) {
  if (typeof Fuse === "undefined") return;
  // Search across display_name AND aliases so e.g. "Stockton" or "Ochai" match too.
  fuseInstance = new Fuse(pool, {
    keys: ["display_name", "aliases"],
    threshold: 0.4,
    distance: 100,
    minMatchCharLength: 1
  });
}

function resetGuessState() {
  wrongAttempts = 0;
  revealedTiers = new Set();
  const input = document.getElementById("mystery-guess-input");
  const successEl = document.getElementById("mystery-success");
  const nameEl = document.getElementById("mystery-name");
  const avatarEl = document.getElementById("mystery-avatar");
  const nextBtn = document.getElementById("mystery-next-btn");
  const guessRow = document.getElementById("mystery-guess-row");
  const attemptsEl = document.getElementById("mystery-attempts");
  const hintsEl = document.getElementById("mystery-hints");

  input.value = "";
  input.disabled = false;
  successEl.hidden = true;
  nameEl.textContent = "";
  avatarEl.textContent = "?";
  avatarEl.classList.remove("is-revealed");
  avatarEl.style.backgroundImage = "";
  avatarEl.style.filter = "";
  nextBtn.style.display = "none";
  guessRow.style.display = "flex";
  attemptsEl.textContent = "";
  if (hintsEl) hintsEl.innerHTML = "";
  closeSuggestions();
}

function startNewRound() {
  currentTarget = pickTarget(currentPool);
  lastTargetName = currentTarget.display_name;
  resetGuessState();
  renderJourney(currentTarget);
  document.getElementById("mystery-guess-input").focus();
}

function closeSuggestions() {
  const list = document.getElementById("mystery-suggestions");
  if (!list) return;
  list.innerHTML = "";
  list.classList.remove("is-open");
  activeSuggestionIndex = -1;
}

function renderSuggestions(query) {
  const list = document.getElementById("mystery-suggestions");
  if (!query || !fuseInstance) {
    closeSuggestions();
    return;
  }
  const matches = fuseInstance.search(query, { limit: MAX_SUGGESTIONS }).map((r) => r.item);
  if (matches.length === 0) {
    closeSuggestions();
    return;
  }
  list.innerHTML = matches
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

// ---------- Hint system ----------
// Each wrong guess unlocks the next tier in HINT_TIERS, in order.
// Hints accumulate — once unlocked, a hint stays visible for the round.

function hintLabel(key) {
  const labels = {
    basics: "teamHub.whoAmI.hint.basics",
    physical: "teamHub.whoAmI.hint.physical",
    college: "teamHub.whoAmI.hint.college",
    stats: "teamHub.whoAmI.hint.stats",
    awards: "teamHub.whoAmI.hint.awards",
    photo: "teamHub.whoAmI.hint.photo"
  };
  const fallback = {
    basics: "Position & Jersey",
    physical: "Height, Weight & Country",
    college: "College & Draft",
    stats: "Career Stats",
    awards: "Awards",
    photo: "Photo"
  };
  return typeof t === "function" ? t(labels[key]) : fallback[key];
}

function buildHintValue(key, player) {
  const p = player.profile || {};
  const a = player.awards || {};
  switch (key) {
    case "basics": {
      const jersey = Array.isArray(p.jersey_numbers) && p.jersey_numbers.length
        ? `#${p.jersey_numbers.join(", #")}`
        : "—";
      return `${p.position || "—"} · ${jersey}`;
    }
    case "physical":
      return `${p.height || "—"} · ${p.weight ? p.weight + " lb" : "—"} · ${p.country || "—"}`;
    case "college":
      return `${p.college || "—"} · ${p.draft || "—"}`;
    case "stats": {
      const s = p.stats || {};
      const ppg = typeof s.ppg === "number" ? s.ppg.toFixed(1) : "—";
      const rpg = typeof s.rpg === "number" ? s.rpg.toFixed(1) : "—";
      const apg = typeof s.apg === "number" ? s.apg.toFixed(1) : "—";
      return `${ppg} PPG · ${rpg} RPG · ${apg} APG`;
    }
    case "awards": {
      const bits = [];
      if (a.is_nba_75_legend) bits.push("NBA 75th Anniversary Team");
      if (a.all_star_selected) bits.push(`${a.all_star_count || 0}x All-Star`);
      if (a.mvp_count) bits.push(`${a.mvp_count}x MVP`);
      if (a.championships) bits.push(`${a.championships}x Champion`);
      return bits.length ? bits.join(" · ") : (typeof t === "function" ? t("teamHub.whoAmI.hint.noAwards") : "No major awards on record");
    }
    default:
      return "";
  }
}

function renderHint(key, player) {
  const hintsEl = document.getElementById("mystery-hints");
  if (!hintsEl) return;

  if (key === "photo") {
    const url = player.media && player.media.headshot_url;
    if (!isSafeHeadshotUrl(url)) return;
    const wrap = document.createElement("div");
    wrap.className = "journey-badge";
    wrap.style.display = "flex";
    wrap.style.gap = "8px";
    wrap.innerHTML = `<span>${hintLabel("photo")}</span>`;
    hintsEl.appendChild(wrap);

    // Blurred headshot goes into the avatar circle itself.
    const avatarEl = document.getElementById("mystery-avatar");
    avatarEl.textContent = "";
    avatarEl.style.backgroundImage = `url(${JSON.stringify(url)})`;
    avatarEl.style.backgroundSize = "cover";
    avatarEl.style.backgroundPosition = "center";
    avatarEl.style.filter = "blur(6px)";
    return;
  }

  const badge = document.createElement("span");
  badge.className = "journey-badge";
  badge.textContent = `${hintLabel(key)}: ${buildHintValue(key, player)}`;
  hintsEl.appendChild(badge);
}

function revealNextHintTier() {
  // wrongAttempts is 1-based by the time this runs (incremented just before).
  const tierIndex = wrongAttempts - 1;
  if (tierIndex < 0 || tierIndex >= HINT_TIERS.length) return;
  const tier = HINT_TIERS[tierIndex];
  if (revealedTiers.has(tier)) return;
  revealedTiers.add(tier);
  renderHint(tier, currentTarget);
}

// ---------- Guess handling ----------

function revealAnswer() {
  const nameEl = document.getElementById("mystery-name");
  const avatarEl = document.getElementById("mystery-avatar");
  const successEl = document.getElementById("mystery-success");
  const nextBtn = document.getElementById("mystery-next-btn");
  const guessRow = document.getElementById("mystery-guess-row");
  const input = document.getElementById("mystery-guess-input");

  nameEl.textContent = currentTarget.display_name;

  const headshot = currentTarget.media && currentTarget.media.headshot_url;
  if (isSafeHeadshotUrl(headshot)) {
    avatarEl.textContent = "";
    avatarEl.style.backgroundImage = `url(${JSON.stringify(headshot)})`;
    avatarEl.style.backgroundSize = "cover";
    avatarEl.style.backgroundPosition = "center";
    avatarEl.style.filter = "none";
  } else {
    avatarEl.textContent = getInitials(currentTarget.display_name);
  }
  avatarEl.classList.add("is-revealed");

  successEl.hidden = false;
  guessRow.style.display = "none";
  nextBtn.style.display = "inline-block";
  input.disabled = true;
  closeSuggestions();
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

function checkGuess(rawGuess) {
  if (!String(rawGuess || "").trim() || !currentTarget) return;

  if (matchesTarget(rawGuess, currentTarget)) {
    revealAnswer();
    return;
  }

  wrongAttempts += 1;
  updateAttemptsLabel();
  playShakeAnimation();
  revealNextHintTier();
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

  const teamPool = buildTeamPool(currentTeam);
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