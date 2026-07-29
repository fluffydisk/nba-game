// One-off data fixer for whoami-players.json
// Usage: node scripts/fix-whoami-players.js
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "public", "data");
const WHOAMI_PATH = path.join(ROOT, "whoami-players.json");
const LEGACY_PATH = path.join(ROOT, "players.json");
const TEAMS_PATH = path.join(ROOT, "teams.json");

const VALID_TEAMS = new Set(
  JSON.parse(fs.readFileSync(TEAMS_PATH, "utf8")).map((t) => t.abbr)
);

const TEAM_ABBR_MAP = {
  CHH: "CHA",
  NOH: "NOP",
  NJN: "BKN",
  SEA: "OKC",
  NOK: "NOP",
  VAN: "MEM",
  PHL: "PHI",
  GOS: "GSW",
  SAN: "SAS",
  UTH: "UTA",
  BAL: "WAS",
  SDC: "LAC",
  // Historical franchises mapped to their current NBA team
  ROC: "SAC",
  CIN: "SAC",
  KCK: "SAC",
  PHW: "GSW",
  SFW: "GSW",
  MIH: "ATL",
  STL: "ATL",
  MNL: "LAL",
  FTW: "DET",
  TCB: "ATL",
  SYR: "PHI",
  INO: "IND",
  CHS: "CHI",
  AND: "IND"
};

const MANUAL_STINTS = {
  "terrico white": [{ team: "DET", years: "2010-2010" }],
  "gus johnson": [{ team: "WAS", years: "1963-1972" }],
  "ausar thompson": [{ team: "DET", years: "2023-2026" }],
  "jaime jaquez jr.": [{ team: "MIA", years: "2023-2026" }],
  "andre jackson jr.": [{ team: "MIL", years: "2023-2026" }],
  "trayce jackson-davis": [{ team: "GSW", years: "2023-2026" }],
  "bobby portis jr.": [
    { team: "CHI", years: "2015-2017" },
    { team: "WAS", years: "2017-2018" },
    { team: "NYK", years: "2018-2019" },
    { team: "MIL", years: "2019-2026" }
  ]
};

function mapTeam(abbr) {
  return TEAM_ABBR_MAP[abbr] || abbr;
}

function normalizeName(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/\s+(jr\.?|sr\.?|ii|iii|iv)$/i, "")
    .replace(/[.\-'']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function dedupeStints(stints) {
  const out = [];
  for (const stint of stints) {
    const team = mapTeam(stint.team);
    if (!VALID_TEAMS.has(team)) continue;
    if (out.length && out[out.length - 1].team === team) continue;
    out.push({ ...stint, team });
  }
  return out;
}

function teamsToStints(teams, careerSpan) {
  const years = careerSpan || "—";
  const seen = new Set();
  const out = [];
  for (const raw of teams) {
    const team = mapTeam(raw);
    if (!VALID_TEAMS.has(team) || seen.has(team)) continue;
    seen.add(team);
    out.push({ team, years });
  }
  return out;
}

function buildLegacyLookup(legacyPlayers) {
  const byExact = new Map();
  const byNormalized = new Map();
  for (const player of legacyPlayers) {
    byExact.set(player.name.toLowerCase(), player.teams);
    const key = normalizeName(player.name);
    if (!byNormalized.has(key)) byNormalized.set(key, player.teams);
  }
  return { byExact, byNormalized };
}

function resolveStintsFromLegacy(player, lookup) {
  const exact = lookup.byExact.get(player.display_name.toLowerCase());
  if (exact?.length) return teamsToStints(exact, player.profile?.career_span);

  const normalized = lookup.byNormalized.get(normalizeName(player.display_name));
  if (normalized?.length) return teamsToStints(normalized, player.profile?.career_span);

  const manual = MANUAL_STINTS[player.display_name.toLowerCase()];
  if (manual) return dedupeStints(manual);

  return null;
}

function fixPlayer(player, lookup) {
  let stints = Array.isArray(player.career_stints) ? player.career_stints : [];
  const isNbaOnly = stints.length > 0 && stints.every((s) => s.team === "NBA");

  if (isNbaOnly) {
    const rebuilt = resolveStintsFromLegacy(player, lookup);
    if (rebuilt?.length) stints = rebuilt;
  } else {
    stints = dedupeStints(stints);
  }

  return { ...player, career_stints: stints };
}

function main() {
  const whoami = JSON.parse(fs.readFileSync(WHOAMI_PATH, "utf8"));
  const legacy = JSON.parse(fs.readFileSync(LEGACY_PATH, "utf8"));
  const lookup = buildLegacyLookup(legacy);

  const fixed = whoami.map((player) => fixPlayer(player, lookup));

  const issues = [];
  for (const player of fixed) {
    if (!player.career_stints?.length) {
      issues.push({ type: "empty_stints", name: player.display_name, id: player.id });
      continue;
    }
    for (const stint of player.career_stints) {
      if (!VALID_TEAMS.has(stint.team)) {
        issues.push({
          type: "invalid_team",
          name: player.display_name,
          id: player.id,
          team: stint.team
        });
      }
    }
  }

  fs.writeFileSync(WHOAMI_PATH, `${JSON.stringify(fixed, null, 2)}\n`, "utf8");

  console.log(`Fixed ${fixed.length} players`);
  console.log(`Remaining issues: ${issues.length}`);
  if (issues.length) {
    console.log(JSON.stringify(issues.slice(0, 20), null, 2));
    process.exitCode = 1;
  }
}

main();
