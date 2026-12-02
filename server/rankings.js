const { db, Timestamp, getVerifiedUser } = require("./firebase");
const { error, info } = require("./logger");
const { syncUserProfile } = require("./profiles");
const { getIsoWeek } = require("./identity");
const { attachCurrentProfiles } = require("./scores");

module.exports = function registerRankingRoutes(app) {
  app.get("/api/leaderboard/:mode/:limit?", async (req, res) => {
    const mode = req.params.mode;
    const limit = Math.min(parseInt(req.params.limit) || 50, 100);
    const timeframe = req.query.timeframe === "weekly" ? "weekly" : "all";
    const allowedModes = ["timeAttack", "online"];

    if (!allowedModes.includes(mode)) {
      return res.status(400).json({ error: "invalid_mode" });
    }

    try {
      if (mode === "online") {
        if (timeframe === "weekly") {
          // userStats kariyer boyunca birikimli oldugu icin haftalik veriyi veremez.
          // Bunun yerine son 7 gunun ham mac kayitlarini (leaderboards/online/scores)
          // okuyup kullanici bazinda bellek icinde topluyoruz.
          const weekAgo = Timestamp.fromMillis(Date.now() - 7 * 24 * 60 * 60 * 1000);
          const weeklySnapshot = await db.collection("leaderboards")
            .doc("online")
            .collection("scores")
            .where("createdAt", ">=", weekAgo)
            .orderBy("createdAt", "desc")
            .limit(500)
            .get();

          const statsByUser = {};
          weeklySnapshot.forEach(doc => {
            const d = doc.data();
            const w = (statsByUser[d.winnerId] = statsByUser[d.winnerId] || { userId: d.winnerId, roundsWon: 0, roundsLost: 0 });
            w.roundsWon += d.winnerScore || 0;
            w.roundsLost += d.loserScore || 0;
            const l = (statsByUser[d.loserId] = statsByUser[d.loserId] || { userId: d.loserId, roundsWon: 0, roundsLost: 0 });
            l.roundsWon += d.loserScore || 0;
            l.roundsLost += d.winnerScore || 0;
          });

          let weeklyScores = Object.values(statsByUser).map((s) => {
            const played = s.roundsWon + s.roundsLost;
            return {
              id: s.userId,
              userId: s.userId,
              username: "",
              photoURL: "",
              roundsWon: s.roundsWon,
              roundsLost: s.roundsLost,
              netPoints: s.roundsWon - s.roundsLost,
              winPercentage: played > 0 ? s.roundsWon / played : 0
            };
          });

          weeklyScores = await attachCurrentProfiles(weeklyScores);
          weeklyScores.sort((a, b) => (b.netPoints - a.netPoints) || (b.winPercentage - a.winPercentage));
          weeklyScores = weeklyScores.slice(0, limit);

          return res.json(weeklyScores);
        }

        // Kariyer bazli agregasyon: her kullanici userId ile TEK satir. Stats dokumaninda
        // username/photoURL YOKTUR - asagida users koleksiyonundan dinamik "join" edilir.
        // ONEMLI: All-Time sorgusuna KASITLI OLARAK hicbir tarih/createdAt filtresi
        // eklenmiyor - tum koleksiyon taraniyor. Buraya "where(createdAt >= ...)"
        // gibi bir sinir eklemek All-Time listesini haftalik listeye indirger, YAPMAYIN.
        const snapshot = await db.collection("userStats")
          .orderBy("netPoints", "desc")
          .limit(Math.min(limit * 3, 300))
          .get();

        let scores = [];
        snapshot.forEach(doc => {
          const d = doc.data();
          scores.push({
            id: doc.id,
            userId: doc.id,
            username: "",
            photoURL: "",
            roundsWon: d.roundsWon || 0,
            roundsLost: d.roundsLost || 0,
            netPoints: d.netPoints || 0,
            winPercentage: d.winPercentage || 0
          });
        });

        scores = await attachCurrentProfiles(scores); // users/{userId} -> dinamik isim/foto join
        scores.sort((a, b) => (b.netPoints - a.netPoints) || (b.winPercentage - a.winPercentage));
        scores = scores.slice(0, limit);

        return res.json(scores);
      }

      let scoresQuery = db.collection("leaderboards")
        .doc(mode)
        .collection("scores");

      if (timeframe === "weekly") {
        const weekAgo = Timestamp.fromMillis(Date.now() - 7 * 24 * 60 * 60 * 1000);
        scoresQuery = scoresQuery.where("createdAt", ">=", weekAgo);
      }

      const snapshot = await scoresQuery
        .orderBy("createdAt", "desc")
        .limit(limit)
        .get();

      const scores = [];
      snapshot.forEach(doc => {
        scores.push({ id: doc.id, ...doc.data() });
      });
      res.json(await attachCurrentProfiles(scores));
    } catch (err) {
      error("Leaderboard fetch error:", err);
      res.status(500).json({ error: "fetch_failed" });
    }
  });

  app.post("/api/challenges/:type/submit", async (req, res) => {
    const { type } = req.params;
    const { token, score } = req.body || {};

    if (!["daily", "weekly"].includes(type)) {
      return res.status(400).json({ error: "invalid_type" });
    }
    if (!token || score === undefined || score === null) {
      return res.status(400).json({ error: "missing_token_or_score" });
    }

    try {
      const { decoded, username, photoURL } = await getVerifiedUser(token);

      // Challenge ID: daily -> YYYY-MM-DD, weekly -> YYYY-WNN (ISO week)
      const now = new Date();
      const isoWeek = getIsoWeek(now);
      const challengeId = type === "daily"
        ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
        : `${isoWeek.year}-W${String(isoWeek.week).padStart(2, "0")}`;

      const subRef = db.collection("challenges").doc(challengeId).collection("submissions").doc(decoded.uid);
      const existing = await subRef.get();
      if (existing.exists) {
        const prev = existing.data();
        // Daha once gonderilmis: sadece yeni skor daha iyiyse guncelle (server-authoritative dedupe)
        if (typeof score === "number" && score > (typeof prev.score === "number" ? prev.score : 0)) {
          await subRef.update({ score, submittedAt: Timestamp.now() });
        }
        return res.json({ success: true, alreadySubmitted: true });
      }

      await subRef.set({
        userId: decoded.uid,
        username,
        photoURL,
        score,
        submittedAt: Timestamp.now()
      });

      await syncUserProfile(decoded.uid, username, photoURL);

      info(`Challenge ${type} score saved — ${username}: ${score}`);
      res.json({ success: true });
    } catch (err) {
      error("Challenge submit error:", err);
      res.status(401).json({ error: "auth_failed" });
    }
  });

  // Challenge liderlik tablosu
  app.get("/api/challenges/:type/leaderboard", async (req, res) => {
    const { type } = req.params;
    if (!["daily", "weekly"].includes(type)) {
      return res.status(400).json({ error: "invalid_type" });
    }

    try {
      const now = new Date();
      const iso = getIsoWeek(now);
      const challengeId = type === "daily"
        ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
        : `${iso.year}-W${String(iso.week).padStart(2, "0")}`;

      const snapshot = await db.collection("challenges")
        .doc(challengeId)
        .collection("submissions")
        .orderBy("score", "desc")
        .limit(50)
        .get();

      const scores = [];
      snapshot.forEach(doc => {
        scores.push({ id: doc.id, ...doc.data() });
      });
      res.json(await attachCurrentProfiles(scores));
    } catch (err) {
      error("Challenge leaderboard fetch error:", err);
      res.status(500).json({ error: "fetch_failed" });
    }
  });
};
