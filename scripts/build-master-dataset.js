// scripts/build-master-dataset.js
// Usage: node scripts/build-master-dataset.js
const fs = require("fs");
const path = require("path");

const PUBLIC_DATA = path.join(__dirname, "..", "public", "data");
const SERVER_DATA = path.join(__dirname, "..", "server", "data");
const WHOAMI_CHUNKS = path.join(PUBLIC_DATA, "whoami");

const WHOAMI_PATH = path.join(PUBLIC_DATA, "whoami-players.json");
const LEGACY_PATH = path.join(PUBLIC_DATA, "players.json");
const TEAMS_PATH = path.join(PUBLIC_DATA, "teams.json");

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/ı/g, "i").replace(/i̇/g, "i")
    .replace(/ş/g, "s").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function build() {
  console.log("🏀 Starting master player dataset build & optimization...");

  const teams = JSON.parse(fs.readFileSync(TEAMS_PATH, "utf8"));
  const teamAbbrs = new Set(teams.map((t) => t.abbr));

  const whoamiRaw = JSON.parse(fs.readFileSync(WHOAMI_PATH, "utf8"));
  const legacyRaw = fs.existsSync(LEGACY_PATH) ? JSON.parse(fs.readFileSync(LEGACY_PATH, "utf8")) : [];

  const masterMap = new Map();

  // 1. Process rich whoami dataset
  for (const player of whoamiRaw) {
    if (!player.display_name) continue;
    const normKey = normalizeText(player.display_name);
    masterMap.set(normKey, {
      id: String(player.id || Math.floor(Math.random() * 10000000)),
      display_name: player.display_name,
      aliases: Array.isArray(player.aliases) ? player.aliases : [normalizeText(player.display_name)],
      difficulty: player.difficulty || "medium",
      media: player.media || { headshot_url: "" },
      profile: player.profile || {},
      awards: player.awards || {},
      career_stints: Array.isArray(player.career_stints) ? player.career_stints : []
    });
  }

  // 2. Merge missing legacy players
  let mergedLegacyCount = 0;
  for (const legacy of legacyRaw) {
    if (!legacy.name) continue;
    const normKey = normalizeText(legacy.name);
    if (!masterMap.has(normKey)) {
      const stints = Array.isArray(legacy.teams)
        ? legacy.teams.filter((t) => teamAbbrs.has(t)).map((t) => ({ team: t, years: "—" }))
        : [];
      masterMap.set(normKey, {
        id: `legacy_${Math.floor(Math.random() * 1000000)}`,
        display_name: legacy.name,
        aliases: [normalizeText(legacy.name)],
        difficulty: "medium",
        media: { headshot_url: "" },
        profile: {
          position: legacy.position || "—",
          height: legacy.height || "—",
          country: legacy.country || "—",
          college: legacy.college || "—",
          draft: legacy.draft || "—",
          stats: { ppg: legacy.ppg || null, rpg: legacy.rpg || null, apg: legacy.apg || null }
        },
        awards: {},
        career_stints: stints
      });
      mergedLegacyCount++;
    }
  }

  const masterList = Array.from(masterMap.values());

  // Write server master dataset
  if (!fs.existsSync(SERVER_DATA)) fs.mkdirSync(SERVER_DATA, { recursive: true });
  const serverMasterPath = path.join(SERVER_DATA, "master-players.json");
  fs.writeFileSync(serverMasterPath, JSON.stringify(masterList, null, 2), "utf8");
  console.log(`✅ Saved master dataset to server/data/master-players.json (${masterList.length} total players)`);

  // Write lightweight client search index (all players for global autocomplete & attribute comparisons)
  const clientIndex = masterList.map((p) => ({
    id: p.id,
    display_name: p.display_name,
    aliases: p.aliases,
    media: p.media,
    profile: p.profile,
    awards: p.awards,
    career_stints: p.career_stints
  }));
  const clientIndexPath = path.join(PUBLIC_DATA, "player-index.json");
  fs.writeFileSync(clientIndexPath, JSON.stringify(clientIndex), "utf8"); // minified
  const indexSizeKb = Math.round(fs.statSync(clientIndexPath).size / 1024);
  console.log(`✅ Saved lightweight search index to public/data/player-index.json (${indexSizeKb} KB)`);

  // Write per-team whoami chunks for instant team page loading
  if (!fs.existsSync(WHOAMI_CHUNKS)) fs.mkdirSync(WHOAMI_CHUNKS, { recursive: true });
  let chunkCount = 0;
  for (const team of teams) {
    const teamPool = masterList.filter((p) =>
      p.career_stints.some((s) => s.team === team.abbr)
    );
    const chunkPath = path.join(WHOAMI_CHUNKS, `${team.abbr}.json`);
    fs.writeFileSync(chunkPath, JSON.stringify(teamPool), "utf8");
    chunkCount++;
  }
  console.log(`✅ Generated ${chunkCount} per-team data chunks in public/data/whoami/ (~15-25 KB each)`);
}

build();
