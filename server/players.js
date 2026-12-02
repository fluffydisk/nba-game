const fs = require("node:fs");
const crypto = require("node:crypto");
const { playersDataPath, teamsPath, playersData, teamsData, normalizeText } = require("./player-data");

const SESSION_LIFETIME = 30 * 60 * 1000;
const searchIndex = playersData.map((player) => ({
  player,
  names: [player.display_name, player.name, ...(Array.isArray(player.aliases) ? player.aliases : [])].map(normalizeText)
}));

function serializePlayer(player) {
  const teams = Array.isArray(player.teams) ? player.teams : [];
  return {
    id: player.id,
    name: player.name || "",
    display_name: player.display_name || player.name || "",
    aliases: Array.isArray(player.aliases) ? player.aliases : [],
    headshot_url: player.media?.headshot_url || "",
    media: player.media || {},
    profile: player.profile || {},
    awards: player.awards || {},
    difficulty: player.difficulty || "",
    team: Array.isArray(player.teams) ? teams[0] : "",
    teams,
    career_stints: player.career_stints || []
  };
}

module.exports = function registerPlayerRoutes(app) {
  const whoamiSessions = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [sid, session] of whoamiSessions.entries()) {
      if (now - session.createdAt >= SESSION_LIFETIME) whoamiSessions.delete(sid);
    }
  }, 5 * 60 * 1000);

  app.get("/api/players/search", (req, res) => {
    const query = normalizeText(req.query.q).trim();
    if (!query) return res.json([]);
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(20, Math.max(1, requestedLimit)) : 10;
    const matches = [];
    for (const { player, names } of searchIndex) {
      if (!names.some((name) => name.includes(query))) continue;
      matches.push(serializePlayer(player));
      if (matches.length === limit) break;
    }
    res.json(matches);
  });

  // ==========================================
  // API: Players by Team
  // Filters players who have played for a team (career_stints + teams fallback)
  // ==========================================
  app.get("/api/players/team/:teamAbbr", (req, res) => {
    const { teamAbbr } = req.params;
    const abbr = String(teamAbbr || "").toUpperCase().trim();
    if (!abbr || abbr.length !== 3) return res.status(400).json({ error: "invalid_team_abbr" });

    const pool = playersData.filter((p) => {
      const inCareerStints = Array.isArray(p.career_stints) && p.career_stints.some((s) => s.team === abbr);
      const inLegacyTeams = Array.isArray(p.teams) && p.teams.includes(abbr);
      return inCareerStints || inLegacyTeams;
    });

    res.json(pool);
  });

  // Count how many players have played for BOTH teams (used by crossover challenges)
  app.get("/api/players/count", (req, res) => {
    const teamA = String(req.query.teamA || "").toUpperCase().trim();
    const teamB = String(req.query.teamB || "").toUpperCase().trim();
    let count = 0;
    if (teamA && teamB) {
      count = playersData.filter((p) => {
        const list = Array.isArray(p.teams) ? p.teams : (p.career_stints || []).map((s) => s.team);
        return list.includes(teamA) && list.includes(teamB);
      }).length;
    }
    res.json({ count });
  });

  app.post("/api/whoami/start", (req, res) => {
    const { team, difficulty } = req.body || {};
    if (!team) return res.status(400).json({ error: "team_required" });

    let pool = playersData.filter((p) =>
      Array.isArray(p.career_stints) && p.career_stints.some((s) => s.team === team)
    );
    if (difficulty === "easy") pool = pool.filter((p) => p.difficulty === "easy");
    if (pool.length === 0) return res.status(404).json({ error: "no_players_found" });

    const targetPlayer = pool[Math.floor(Math.random() * pool.length)];
    const sessionId = "w_" + crypto.randomBytes(8).toString("hex");

    whoamiSessions.set(sessionId, {
      targetPlayer,
      createdAt: Date.now()
    });

    res.json({
      sessionId,
      stints: targetPlayer.career_stints || []
    });
  });

  app.post("/api/whoami/guess", (req, res) => {
    const { sessionId, guess } = req.body || {};
    const session = whoamiSessions.get(sessionId);
    if (!session || Date.now() - session.createdAt >= SESSION_LIFETIME) {
      whoamiSessions.delete(sessionId);
      return res.status(404).json({ error: "invalid_or_expired_session" });
    }

    const target = session.targetPlayer;
    const rawGuess = String(guess || "").trim();
    const normGuess = normalizeText(rawGuess);

    const guessedPlayer = playersData.find((p) => {
      if (normalizeText(p.display_name || p.name) === normGuess) return true;
      return Array.isArray(p.aliases) && p.aliases.some((a) => normalizeText(a) === normGuess);
    });

    if (!guessedPlayer) return res.status(400).json({ error: "player_not_found" });

    const isMatch = normalizeText(guessedPlayer.display_name || guessedPlayer.name) === normalizeText(target.display_name || target.name);

    res.json({
      isCorrect: isMatch,
      guessedPlayer,
      targetName: isMatch ? (target.display_name || target.name) : null
    });
  });

  app.get("/api/data-version", (req, res) => {
    try {
      const playersStat = fs.statSync(playersDataPath);
      const teamsStat = fs.statSync(teamsPath);
      const lastModified = Math.max(playersStat.mtimeMs, teamsStat.mtimeMs);
      res.json({
        version: new Date(lastModified).toISOString(),
        playersCount: playersData.length,
        teamsCount: teamsData.length
      });
    } catch (err) {
      res.status(500).json({ error: "data_not_found" });
    }
  });
};
