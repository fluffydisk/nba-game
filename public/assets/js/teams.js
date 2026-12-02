import { fetchJson, loadTeams, normalizeText, teamLogo } from "./game/catalog.js";

const grid = document.getElementById("teams-grid");
const search = document.getElementById("teams-search-input");
const clear = document.getElementById("teams-search-clear");
const reset = document.getElementById("teams-clear-btn");
const skeleton = document.getElementById("teams-skeleton");
const empty = document.getElementById("teams-no-results");
const failure = document.getElementById("teams-load-error");
const count = document.getElementById("teams-result-count");

function createCard(team, brand = {}) {
  const card = document.createElement("a");
  card.className = "team-pick-card";
  card.href = `/${brand.slug || team.abbr.toLowerCase()}`;
  card.style.setProperty("--card-primary", brand.primary || "#ff5a1f");
  card.style.setProperty("--card-secondary", brand.secondary || "#ff7a45");
  card.style.setProperty("--card-glow", "color-mix(in srgb, var(--card-primary) 28%, transparent)");

  const logo = document.createElement("img");
  logo.className = "team-pick-logo";
  logo.loading = "lazy";
  logo.src = teamLogo(team);
  logo.alt = "";

  const abbreviation = document.createElement("span");
  abbreviation.className = "team-pick-abbr";
  abbreviation.textContent = team.abbr;

  const name = document.createElement("span");
  name.className = "team-pick-name";
  name.textContent = team.name;
  card.append(logo, abbreviation, name);
  return card;
}

async function startDirectory() {
  search.disabled = true;
  try {
    const [teams, brands] = await Promise.all([loadTeams(), fetchJson("/data/team-brand.json")]);
    const entries = [...teams].sort((a, b) => a.name.localeCompare(b.name)).map((team) => ({
      card: createCard(team, brands[team.abbr]),
      keywords: normalizeText(`${team.name} ${team.abbr}`)
    }));

    function render() {
      const query = normalizeText(search.value.trim());
      const matches = entries.filter((entry) => entry.keywords.includes(query));
      grid.replaceChildren(...matches.map((entry) => entry.card));
      grid.hidden = !matches.length;
      grid.style.display = matches.length ? "grid" : "none";
      empty.hidden = Boolean(matches.length);
      clear.hidden = !search.value;
      count.textContent = matches.length && matches.length !== entries.length
        ? window.t("teamsPage.resultCount", { count: matches.length })
        : "";
    }

    function resetSearch() {
      search.value = "";
      render();
      search.focus();
    }

    search.disabled = false;
    search.addEventListener("input", render);
    search.addEventListener("keydown", (event) => {
      if (event.key === "Escape") resetSearch();
      if (event.key === "Enter") grid.querySelector("a")?.click();
    });
    clear.addEventListener("click", resetSearch);
    reset.addEventListener("click", resetSearch);
    document.addEventListener("langchange", render);
    render();
  } catch (error) {
    failure.hidden = false;
    console.error("Team directory could not load:", error);
  } finally {
    skeleton.style.display = "none";
  }
}

startDirectory();
