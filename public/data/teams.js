// ==========================================
// teams.js
// /teams — team picker grid that feeds into the Team Fan Hub.
// Loads data/teams.json + data/team-brand.json, renders all 30
// teams as color-themed cards, supports client-side name search,
// and routes to the clean URL /<slug> (team-hub.html via the
// Firebase Hosting rewrite) on click.
// ==========================================

const LOGO_BASE_URL = "https://cdn.nba.com/logos/nba";

let teamsData = [];
let brandMap = {};

// Same Turkish-aware normalize helper as script.js / team-hub.js, so
// search behaves consistently everywhere in the app.
function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/ı/g, "i").replace(/i̇/g, "i")
    .replace(/ş/g, "s").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

async function loadData() {
  const [teamsRes, brandRes] = await Promise.all([
    fetch("data/teams.json"),
    fetch("data/team-brand.json")
  ]);
  teamsData = await teamsRes.json();
  brandMap = await brandRes.json();
}

function buildCard(team) {
  const brand = brandMap[team.abbr] || {};
  const slug = brand.slug || team.abbr.toLowerCase();
  const primary = brand.primary || "#ff5a1f";
  const secondary = brand.secondary || "#ff7a45";

  const card = document.createElement("a");
  card.href = `/${slug}`;
  card.className = "team-pick-card";
  card.dataset.name = team.name;
  card.style.setProperty("--card-primary", primary);
  card.style.setProperty("--card-secondary", secondary);

  const logo = document.createElement("img");
  logo.className = "team-pick-logo";
  logo.loading = "lazy";
  logo.src = `${LOGO_BASE_URL}/${team.id}/global/L/logo.svg`;
  logo.alt = team.name;

  const name = document.createElement("span");
  name.className = "team-pick-name";
  name.textContent = team.name;

  const swatch = document.createElement("span");
  swatch.className = "team-pick-swatch";
  swatch.innerHTML = "<span></span><span></span>";

  card.append(logo, name, swatch);
  return card;
}

function renderGrid(list) {
  const grid = document.getElementById("teams-grid");
  const noResultsEl = document.getElementById("teams-no-results");

  grid.innerHTML = "";

  if (list.length === 0) {
    noResultsEl.hidden = false;
    return;
  }
  noResultsEl.hidden = true;

  const fragment = document.createDocumentFragment();
  list.forEach((team) => fragment.appendChild(buildCard(team)));
  grid.appendChild(fragment);
}

function filterTeams(query) {
  const q = normalizeText(query);
  if (!q) return teamsData;
  return teamsData.filter((team) => normalizeText(team.name).includes(q));
}

function sortedTeams() {
  return [...teamsData].sort((a, b) => a.name.localeCompare(b.name));
}

async function init() {
  const loadingEl = document.getElementById("teams-loading");
  const searchInput = document.getElementById("teams-search-input");

  try {
    await loadData();
  } catch (err) {
    console.error("hoopknowledge: teams list failed to load:", err);
    if (typeof t === "function") loadingEl.textContent = t("teamsPage.loadError");
    return;
  }

  teamsData = sortedTeams();
  loadingEl.hidden = true;
  renderGrid(teamsData);

  searchInput.addEventListener("input", () => {
    renderGrid(filterTeams(searchInput.value));
  });
}

document.addEventListener("DOMContentLoaded", () => {
  if (window.lucide) lucide.createIcons();
});

init();

// PWA Service Worker registration (same as script.js / team-hub.js)
// so this page works offline/installed too.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js")
      .then((reg) => console.log("✅ SW registered:", reg.scope))
      .catch((err) => console.warn("⚠️ SW registration failed:", err));
  });
}
