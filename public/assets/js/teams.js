// ==========================================
// teams.js
// /teams — team picker grid that feeds into the Team Fan Hub.
// Loads data/teams.json + data/team-brand.json, renders all 30
// teams as color-themed cards, supports client-side name search,
// and routes to the clean URL /<slug> (team-hub.html via the
// Firebase Hosting rewrite) on click.
//
// All variables are scoped inside blocks / IIFEs to avoid collision
// with script.js globals (teamsData, LOGO_BASE_URL, etc.) when both
// run on the same page.
// ==========================================

(function() {
"use strict";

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

// Same helper as team-hub.js, so per-team glow colors are computed the
// same way everywhere they're used.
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

async function loadData() {
  const [teamsRes, brandRes] = await Promise.all([
    fetch("/data/teams.json"),
    fetch("/data/team-brand.json")
  ]);
  if (!teamsRes.ok || !brandRes.ok) throw new Error("Team data request failed");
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
  card.style.setProperty("--card-primary", primary);
  card.style.setProperty("--card-secondary", secondary);
  card.style.setProperty("--card-glow", hexToRgba(primary, 0.28));

  const logo = document.createElement("img");
  logo.className = "team-pick-logo";
  logo.loading = "lazy";
  logo.src = `${LOGO_BASE_URL}/${team.id}/global/L/logo.svg`;
  logo.alt = "";
  logo.setAttribute("aria-hidden", "true");

  const abbr = document.createElement("span");
  abbr.className = "team-pick-abbr";
  abbr.textContent = team.abbr;

  const name = document.createElement("span");
  name.className = "team-pick-name";
  name.textContent = team.name;

  card.append(logo, abbr, name);
  return card;
}

function renderGrid(list) {
  const grid = document.getElementById("teams-grid");
  const noResultsEl = document.getElementById("teams-no-results");
  const loadErrorEl = document.getElementById("teams-load-error");
  const skeletonEl = document.getElementById("teams-skeleton");
  const countEl = document.getElementById("teams-result-count");

  if (!grid) return;

  grid.innerHTML = "";

  if (list.length === 0) {
    if (skeletonEl) skeletonEl.style.display = "none";
    if (loadErrorEl) loadErrorEl.style.display = "none";
    grid.style.display = "none";
    if (noResultsEl) noResultsEl.style.display = "";
    if (countEl) countEl.textContent = "";
    return;
  }

  if (skeletonEl) skeletonEl.style.display = "none";
  if (loadErrorEl) loadErrorEl.style.display = "none";
  if (noResultsEl) noResultsEl.style.display = "none";
  grid.style.display = "grid";

  const fragment = document.createDocumentFragment();
  list.forEach((team, i) => {
    const card = buildCard(team);
    card.style.setProperty("--i", i);
    fragment.appendChild(card);
  });
  grid.appendChild(fragment);

  if (countEl) {
    countEl.textContent = list.length === teamsData.length
      ? ""
      : (typeof t === "function"
          ? t("teamsPage.resultCount", { count: list.length })
          : `${list.length} teams`);
  }
}

function filterTeams(query) {
  const q = normalizeText(query);
  if (!q) return teamsData;
  return teamsData.filter((team) => normalizeText(team.name).includes(q));
}

function sortedTeams() {
  return [...teamsData].sort((a, b) => a.name.localeCompare(b.name));
}

function runSearch(value) {
  const clearBtn = document.getElementById("teams-search-clear");
  if (clearBtn) clearBtn.hidden = !value;
  renderGrid(filterTeams(value));
}

async function init() {
  const skeletonEl = document.getElementById("teams-skeleton");
  const loadErrorEl = document.getElementById("teams-load-error");
  const gridEl = document.getElementById("teams-grid");
  const noResultsEl = document.getElementById("teams-no-results");
  const searchInput = document.getElementById("teams-search-input");
  const clearBtn = document.getElementById("teams-search-clear");
  const noResultsClearBtn = document.getElementById("teams-clear-btn");

  try {
    await loadData();
  } catch (err) {
    console.error("hoopknowledge: teams list failed to load:", err);
    if (skeletonEl) skeletonEl.style.display = "none";
    if (loadErrorEl) loadErrorEl.style.display = "";
    if (noResultsEl) noResultsEl.style.display = "none";
    if (gridEl) gridEl.style.display = "none";
    return;
  }

  teamsData = sortedTeams();
  if (skeletonEl) skeletonEl.style.display = "none";
  if (loadErrorEl) loadErrorEl.style.display = "none";
  if (noResultsEl) noResultsEl.style.display = "none";
  renderGrid(teamsData);

  if (searchInput) {
    searchInput.addEventListener("input", () => runSearch(searchInput.value));

    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        searchInput.value = "";
        runSearch("");
        searchInput.blur();
      }
      if (e.key === "Enter") {
        const firstCard = document.querySelector("#teams-grid .team-pick-card");
        if (firstCard) firstCard.click();
      }
    });
  }

  const resetSearch = () => {
    if (searchInput) searchInput.value = "";
    runSearch("");
    if (searchInput) searchInput.focus();
  };

  if (clearBtn) clearBtn.addEventListener("click", resetSearch);
  if (noResultsClearBtn) noResultsClearBtn.addEventListener("click", resetSearch);
}

// Init on DOMContentLoaded (same as script.js)
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    init();
  });
} else {
  init();
}

})();