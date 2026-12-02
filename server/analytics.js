const { db, FieldValue } = require("./firebase");
const { error } = require("./logger");

module.exports = function registerAnalyticsRoutes(app, io) {
  function getTodayDateId() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  const ALLOWED_SOURCES = ["tiktok", "instagram", "twitter", "facebook", "youtube", "google", "direct", "other"];
  function normalizeSource(raw) {
    const s = String(raw || "").toLowerCase().trim();
    return ALLOWED_SOURCES.includes(s) ? s : "other";
  }

  // event name -> Firestore dot-path field it increments
  const ALLOWED_ENGAGEMENT_EVENTS = {
    game_start_time_rush: "gameModes.time_rush",
    game_start_one_vs_one: "gameModes.one_vs_one",
    game_start_challenges: "gameModes.challenges",
    conversion_guest_to_registered: "conversions"
  };

  app.post("/api/track-visit", async (req, res) => {
    try {
      const dateId = getTodayDateId();
      const hour = new Date().getHours(); // server clock only - not client-trustable
      const source = normalizeSource(req.body?.source);

      await db.collection("daily_analytics").doc(dateId).set({
        date: dateId,
        visits: FieldValue.increment(1),
        [`hourly.${hour}`]: FieldValue.increment(1),
        [`referrals.${source}`]: FieldValue.increment(1)
      }, { merge: true });
      res.json({ success: true });
    } catch (err) {
      error("Visit tracking error:", err.message);
      res.status(500).json({ error: "tracking_failed" });
    }
  });

  // ==========================================
  // GDPR-COMPLIANT ENGAGEMENT TRACKING
  // Only whitelisted event names are accepted (see ALLOWED_ENGAGEMENT_EVENTS),
  // so the client can never write an arbitrary Firestore field.
  // ==========================================
  app.post("/api/track-event", async (req, res) => {
    try {
      const fieldPath = ALLOWED_ENGAGEMENT_EVENTS[req.body?.event];
      if (!fieldPath) return res.status(400).json({ error: "invalid_event" });

      const dateId = getTodayDateId();
      await db.collection("daily_analytics").doc(dateId).set({
        date: dateId,
        [fieldPath]: FieldValue.increment(1)
      }, { merge: true });
      res.json({ success: true });
    } catch (err) {
      error("Event tracking error:", err.message);
      res.status(500).json({ error: "tracking_failed" });
    }
  });

  // ==========================================
  // ADMIN ANALYTICS DASHBOARD (isAdmin-only)
  // ==========================================
  // Cheap, Firestore-free endpoint for the pulsing "Active Connections" KPI.
  // Safe to poll every few seconds without touching your Spark plan's read quota.
  app.get("/api/admin/live", (req, res) => {
    res.json({ activeUsers: io.engine.clientsCount });
  });

  app.get("/api/admin/analytics", async (req, res) => {
    try {
      const activeUsers = io.engine.clientsCount;
      const todayId = getTodayDateId();

      const requestedDate = String(req.query.date || "");
      const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate);
      const dateId = isValidDate ? requestedDate : todayId;

      const snapshot = await db.collection("daily_analytics")
        .orderBy("date", "desc")
        .limit(14)
        .get();

      const historicalVisits = snapshot.docs
        .map((doc) => ({ date: doc.id, visits: doc.data().visits || 0 }))
        .reverse(); // oldest -> newest, easier to chart left-to-right

      // If the requested day is within the last 14 (the common case), reuse
      // that batch instead of an extra read. Otherwise fetch just that one
      // document by id - a single, cheap read, safe on the free Spark plan.
      let dayData;
      const cachedDoc = snapshot.docs.find((doc) => doc.id === dateId);
      if (cachedDoc) {
        dayData = cachedDoc.data();
      } else {
        const dayDoc = await db.collection("daily_analytics").doc(dateId).get();
        dayData = dayDoc.exists ? dayDoc.data() : {};
      }

      const hourlyMap = dayData.hourly || {};
      const hourlyDistribution = Array.from({ length: 24 }, (_, h) => hourlyMap[h] ?? hourlyMap[String(h)] ?? 0);

      const referrals = {
        tiktok: 0, instagram: 0, twitter: 0, facebook: 0, youtube: 0, google: 0, direct: 0, other: 0,
        ...(dayData.referrals || {})
      };

      const gameModes = {
        time_rush: dayData.gameModes?.time_rush || 0,
        one_vs_one: dayData.gameModes?.one_vs_one || 0,
        challenges: dayData.gameModes?.challenges || 0
      };

      const conversions = dayData.conversions || 0;
      const dayVisits = dayData.visits || 0;
      const conversionRate = dayVisits > 0 ? Number(((conversions / dayVisits) * 100).toFixed(1)) : 0;

      const usersCountSnap = await db.collection("users").count().get();
      const totalRegisteredUsers = usersCountSnap.data().count;

      res.json({
        selectedDate: dateId,
        activeUsers,
        historicalVisits,
        hourlyDistribution,
        referrals,
        gameModes,
        conversions,
        conversionRate,
        totalRegisteredUsers
      });
    } catch (err) {
      error("Admin analytics fetch error:", err.message);
      res.status(500).json({ error: "fetch_failed" });
    }
  });
};
