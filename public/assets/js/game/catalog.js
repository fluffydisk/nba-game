export const SERVER_URL = "https://api.hoopknowledge.com";
export const PLAYERS_API_URL = "https://nba-game-backend-u3a6.onrender.com";
export const LOGO_BASE_URL = "https://cdn.nba.com/logos/nba";

export function normalizeText(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

let teamsRequest;

export function loadTeams() {
  teamsRequest ??= fetchJson("/data/teams.json").catch((error) => {
    teamsRequest = undefined;
    throw error;
  });
  return teamsRequest;
}

export async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed (${response.status}) for ${url}`);
  return response.json();
}

export async function searchPlayers(query, limit = 10) {
  const q = String(query ?? "").trim();
  if (!q) return [];
  const params = new URLSearchParams({ q, limit });
  const result = await fetchJson(`${PLAYERS_API_URL}/api/players/search?${params}`);
  return Array.isArray(result) ? result : [];
}

export function teamLogo(team) {
  return `${LOGO_BASE_URL}/${team.id}/global/L/logo.svg`;
}
