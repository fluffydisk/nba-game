// ==========================================
// team-hub.js — Phase 1
// Team-Specific Fan Hub: dynamic theming + "Who Am I?" mode.
// No server route backs this page yet — the team is resolved
// entirely client-side from ?team=<slug> against data/team-brand.json.
// No DB sync / badges / stat counters here by design (Phase 1 scope).
// ==========================================

const LOGO_BASE_URL = "https://cdn.nba.com/logos/nba";
const MAX_SUGGESTIONS = 8;

let teamsData = [];
let playersData = [];
let brandMap = {};
let currentTeam = null;
let currentPool = [];
let currentTarget = null;
let lastTargetName = null;
let wrongAttempts = 0;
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
  const [teamsRes, playersRes, brandRes] = await Promise.all([
    fetch("/data/teams.json"),
    fetch("/data/players.json"),
    fetch("/data/team-brand.json")
  ]);
  teamsData = await teamsRes.json();
  playersData = await playersRes.json();
  brandMap = await brandRes.json();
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
document.title = `${team.name} Fan Hub | hoopknowledge.com`;

  const slug = window.location.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
  const pageUrl = `https://www.hoopknowledge.com/${slug}`;
  const pageDescription = `Guess the mystery ${team.name} player from their career journey on hoopknowledge.com.`;
  const teamLogoUrl = `${LOGO_BASE_URL}/${team.id}/global/L/logo.svg`;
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
    "isPartOf": { "@type": "WebSite", "name": "hoopknowledge.com", "url": "https://www.hoopknowledge.com/" }
  });
  document.head.appendChild(jsonLdEl);

  const subtitleEl = document.getElementById("who-am-i-subtitle");
  if (subtitleEl && typeof t === "function") {
    subtitleEl.textContent = t("teamHub.whoAmI.subtitle", { team: team.name });
  }
}

function buildPool(team) {
  return playersData.filter((p) => Array.isArray(p.teams) && p.teams.includes(team.abbr));
}

function isValidPlayerName(name) {
  const s = String(name || "").trim();
  if (!s || s.length > 60) return false;
  // Reject anything that looks like injected code/markup rather than a person's name.
  if (/[{}();<>]|function\s*\(/.test(s)) return false;
  return true;
}

function pickTarget(pool) {
  const safePool = pool.filter((p) => isValidPlayerName(p.name));
  const usablePool = safePool.length ? safePool : pool;
  if (usablePool.length === 1) return usablePool[0];
  let candidate;
  do {
    candidate = usablePool[Math.floor(Math.random() * usablePool.length)];
  } while (candidate.name === lastTargetName);
  return candidate;
}

function renderJourney(player) {
  const journeyEl = document.getElementById("mystery-journey");
  journeyEl.innerHTML = "";
  player.teams.forEach((abbr, idx) => {
    if (idx > 0) {
      const arrow = document.createElement("span");
      arrow.className = "journey-arrow";
      arrow.textContent = "➔";
      journeyEl.appendChild(arrow);
    }
    const badge = document.createElement("span");
    badge.className = "journey-badge" + (abbr === currentTeam.abbr ? " is-current-team" : "");
    badge.textContent = teamNameByAbbr(abbr);
    journeyEl.appendChild(badge);
  });
}

function setupFuse(pool) {
  if (typeof Fuse === "undefined") return;
  fuseInstance = new Fuse(pool, {
    keys: ["name"],
    threshold: 0.4,
    distance: 100,
    minMatchCharLength: 1
  });
}

function resetGuessState() {
  wrongAttempts = 0;
  const input = document.getElementById("mystery-guess-input");
  const successEl = document.getElementById("mystery-success");
  const nameEl = document.getElementById("mystery-name");
  const avatarEl = document.getElementById("mystery-avatar");
  const nextBtn = document.getElementById("mystery-next-btn");
  const guessRow = document.getElementById("mystery-guess-row");
  const attemptsEl = document.getElementById("mystery-attempts");

  input.value = "";
  input.disabled = false;
  successEl.hidden = true;
  nameEl.textContent = "";
  avatarEl.textContent = "?";
  avatarEl.classList.remove("is-revealed");
  nextBtn.style.display = "none";
  guessRow.style.display = "flex";
  attemptsEl.textContent = "";
  closeSuggestions();
}

function startNewRound() {
  currentTarget = pickTarget(currentPool);
  lastTargetName = currentTarget.name;
  resetGuessState();
  renderJourney(currentTarget);
  document.getElementById("mystery-guess-input").focus();
}

function closeSuggestions() {
  const list = document.getElementById("mystery-suggestions");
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
    .map((p) => `<li data-name="${escapeHtml(p.name)}">${escapeHtml(p.name)}</li>`)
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

// Highlights the suggestion at activeSuggestionIndex and keeps it in view.
// Also mirrors the highlighted name into the input so Tab/Enter feel
// consistent whether or not the user has looked at the dropdown.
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

function revealAnswer() {
  const nameEl = document.getElementById("mystery-name");
  const avatarEl = document.getElementById("mystery-avatar");
  const successEl = document.getElementById("mystery-success");
  const nextBtn = document.getElementById("mystery-next-btn");
  const guessRow = document.getElementById("mystery-guess-row");
  const input = document.getElementById("mystery-guess-input");

  nameEl.textContent = currentTarget.name;
  avatarEl.textContent = getInitials(currentTarget.name);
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
  if (typeof t === "function") {
    attemptsEl.textContent = t("teamHub.whoAmI.attemptsLabel", { count: wrongAttempts });
  }
}

function checkGuess(rawGuess) {
  const guess = normalizeText(rawGuess);
  if (!guess || !currentTarget) return;

  if (guess === normalizeText(currentTarget.name)) {
    revealAnswer();
    return;
  }

  wrongAttempts += 1;
  updateAttemptsLabel();
  playShakeAnimation();
}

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

  currentPool = buildPool(currentTeam);
  loadingEl.hidden = true;

  if (currentPool.length === 0) {
    showEmptyState();
    return;
  }

  setupFuse(currentPool);
  document.getElementById("who-am-i").hidden = false;
  startNewRound();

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
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".mystery-guess-row")) closeSuggestions();
  });

  document.getElementById("mystery-next-btn").addEventListener("click", startNewRound);
}

init();

// Dil değişikliğini dinle — dinamik metinleri güncelle
document.addEventListener("langchange", () => {
  // Subtitle metnini güncelle
  const subtitleEl = document.getElementById("who-am-i-subtitle");
  if (subtitleEl && currentTeam && typeof t === "function") {
    subtitleEl.textContent = t("teamHub.whoAmI.subtitle", { team: currentTeam.name });
  }
  // Deneme sayacını güncelle
  const attemptsEl = document.getElementById("mystery-attempts");
  if (attemptsEl && typeof t === "function") {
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
