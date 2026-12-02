const { admin, db, Timestamp, FieldValue, getVerifiedUser } = require("./firebase");
const { error, warn, info } = require("./logger");
const { buildPublicUserId, isGuestStyleName } = require("./identity");
const { syncUserProfile } = require("./profiles");
const { saveTimeAttackScore } = require("./scores");

module.exports = function registerAccountRoutes(app) {
  app.post("/api/score/timeattack", async (req, res) => {
    const { token, score, coins } = req.body || {};
    if (!token || score === undefined || score === null) {
      return res.status(400).json({ error: "missing_token_or_score" });
    }
    try {
      const { decoded, username, photoURL } = await getVerifiedUser(token);
      await saveTimeAttackScore(decoded.uid, username, photoURL, score, coins || 0);
      if (typeof coins === "number" && coins > 0) {
        await db.collection("users").doc(decoded.uid).set(
          { coins: FieldValue.increment(coins), updatedAt: Timestamp.now() },
          { merge: true }
        );
      }
      res.json({ success: true });
    } catch (err) {
      error("TimeAttack score save failed:", err);
      res.status(401).json({ error: "auth_failed" });
    }
  });

  // ==========================================
  // PROFIL BILGISI (GET /api/profile/me)
  // Kullanici avatar'i, coin'leri, oyun gecmisi ve istatistiklerini dondurur.
  // ==========================================
  app.get("/api/profile/me", async (req, res) => {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ error: "no_token" });

    try {
      const decoded = await admin.auth().verifyIdToken(token);
      const uid = decoded.uid;

      const [userDoc, statsDoc] = await Promise.all([
        db.collection("users").doc(uid).get(),
        db.collection("userStats").doc(uid).get()
      ]);

      const userData = userDoc.exists ? userDoc.data() : {};
      const statsData = statsDoc.exists ? statsDoc.data() : {};

      // Son 20 oyun gecmisi
      const recentGamesSnapshot = await db.collection("gameHistory")
        .doc(uid).collection("games")
        .orderBy("createdAt", "desc")
        .limit(20)
        .get();

      const recentGames = [];
      recentGamesSnapshot.forEach((doc) => {
        const d = doc.data();
        recentGames.push({
          id: doc.id,
          mode: d.mode || "unknown",
          score: d.score ?? null,
          result: d.result || null,
          opponent: d.opponent || null,
          date: d.createdAt ? d.createdAt.toDate().toISOString() : null
        });
      });

      res.json({
        username: userData.username || decoded.name || (decoded.email || "").split("@")[0] || "Player",
        photoURL: userData.photoURL || "",
        coins: typeof userData.coins === "number" ? userData.coins : 0,
        stats: {
          totalTimeAttackGames: statsData.totalTimeAttackGames || 0,
          bestTimeAttackScore: statsData.bestTimeAttackScore || 0
        },
        recentGames
      });
    } catch (err) {
      error("Profile fetch error:", err.message);
      if (err?.code === "auth/id-token-expired") return res.status(401).json({ error: "auth_failed" });
      res.status(500).json({ error: "profile_fetch_failed" });
    }
  });

  // ==========================================
  // PROFIL GUNCELLEME (Identity Update)
  // ==========================================
  function sanitizeUsername(raw) {
    return String(raw || "").trim().slice(0, 24);
  }

  function isValidAvatarUrl(raw) {
    const value = String(raw || "").trim();
    if (!value) return true; // bos = avatar kaldirilsin
    if (value.length > 500) return false;
    try {
      const u = new URL(value);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }

  app.post("/api/user/update", async (req, res) => {
    const { token, username, photoURL } = req.body || {};
    if (!token) return res.status(400).json({ error: "missing_token" });

    try {
      const decoded = await admin.auth().verifyIdToken(token);
      const uid = decoded.uid;

      const updates = {};
      if (username !== undefined) {
        const cleanUsername = sanitizeUsername(username);
        if (cleanUsername.length < 2) {
          return res.status(400).json({ error: "invalid_username" });
        }
        updates.displayName = cleanUsername;
      }
      if (photoURL !== undefined) {
        if (!isValidAvatarUrl(photoURL)) {
          return res.status(400).json({ error: "invalid_photo_url" });
        }
        updates.photoURL = String(photoURL || "").trim() || null;
      }
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "no_fields_to_update" });
      }

      // Firebase Auth kaydini guncelle - kimlik verisinin tek kaynagi burasi
      const updatedRecord = await admin.auth().updateUser(uid, updates);

      // Profilin TEK kaynagi: users/{uid}. Stats dokumaninda username hicbir zaman TUTULMAZ.
      await syncUserProfile(uid, updatedRecord.displayName || "", updatedRecord.photoURL || "");

      res.json({
        success: true,
        username: updatedRecord.displayName || "",
        photoURL: updatedRecord.photoURL || ""
      });
    } catch (err) {
      error("User update error:", err);
      if (err?.code === "auth/id-token-expired" || err?.code === "auth/argument-error") {
        return res.status(401).json({ error: "auth_failed" });
      }
      res.status(500).json({ error: "update_failed" });
    }
  });

  // ==========================================
  // ACCOUNT DELETION (DSGVO Art. 17 - Recht auf Löschung)
  // Kullaniciya ait tum Firestore verilerini ve Firebase Auth kaydini
  // kalici olarak siler. Geri alinamaz - client tarafinda onay zaten alinmis
  // olmali (bkz. script.js showConfirm).
  // ==========================================
  async function deleteCollectionDocs(query) {
    const snapshot = await query.get();
    if (snapshot.empty) return;
    const batch = db.batch();
    snapshot.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }

  async function deleteUserData(uid) {
    const stepErrors = [];

    try {
      await deleteCollectionDocs(db.collection("gameHistory").doc(uid).collection("games"));
      await db.collection("gameHistory").doc(uid).delete();
    } catch (err) {
      stepErrors.push("gameHistory");
      error(`deleteUserData[${uid}] gameHistory step failed:`, err.message);
    }

    try {
      await db.collection("userStats").doc(uid).delete();
    } catch (err) {
      stepErrors.push("userStats");
      error(`deleteUserData[${uid}] userStats step failed:`, err.message);
    }

    try {
      await db.collection("users").doc(uid).delete();
    } catch (err) {
      stepErrors.push("users");
      error(`deleteUserData[${uid}] users step failed:`, err.message);
    }

    try {
      await deleteCollectionDocs(
        db.collection("leaderboards").doc("timeAttack").collection("scores").where("userId", "==", uid)
      );
    } catch (err) {
      stepErrors.push("leaderboards");
      error(`deleteUserData[${uid}] leaderboards step failed:`, err.message);
    }

    try {
      await deleteCollectionDocs(db.collectionGroup("submissions").where("userId", "==", uid));
    } catch (err) {
      stepErrors.push("challengeSubmissions");
      error(
        `deleteUserData[${uid}] challenge submissions step failed ` +
        `(missing Firestore collection-group index — create in Firebase Console > Firestore > Indexes):`,
        err.message
      );
    }

    // En kritik adim: Auth kaydi. Bu basarisiz olursa yukarida veri kismen silinmis
    // olsa bile hata firlatilir, cunku kullanici hala giris yapabiliyor demektir.
    await admin.auth().deleteUser(uid);

    if (stepErrors.length > 0) {
      warn(`deleteUserData[${uid}] completed but these steps failed: ${stepErrors.join(", ")}`);
    }
  }

  app.post("/api/account/delete", async (req, res) => {
    const { token } = req.body || {};
    if (!token) return res.status(400).json({ error: "missing_token" });

    try {
      const decoded = await admin.auth().verifyIdToken(token);
      await deleteUserData(decoded.uid);
      info(`Account deleted — uid=${decoded.uid}`);
      res.json({ success: true });
    } catch (err) {
      error("Account delete error:", err);
      if (err?.code === "auth/id-token-expired" || err?.code === "auth/argument-error") {
        return res.status(401).json({ error: "auth_failed" });
      }
      res.status(500).json({ error: "delete_failed" });
    }
  });

  // ==========================================
  // LOGIN-TIME PROFILE SYNC
  // Ensures users/{uid} exists immediately after a real (non-anonymous)
  // sign-in, instead of only being created lazily the first time the user
  // finishes a game or submits a challenge. Idempotent - safe to call on
  // every login, does not overwrite isAdmin (see syncUserProfile).
  // ==========================================
  app.post("/api/user/sync-profile", async (req, res) => {
    const authHeader = req.headers.authorization || "";

    if (!authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            error: "missing_token"
        });
    }

    const token = authHeader.substring(7);

    if (!token) return res.status(400).json({ error: "missing_token" });

    try {
      const { decoded, username, photoURL } = await getVerifiedUser(token);
      await syncUserProfile(decoded.uid, username, photoURL);
      res.json({ success: true });
    } catch (err) {
      error("Login sync error:", err.message);
      if (err?.code === "username_taken") {
        return res.status(409).json({ error: "username_taken" });
      }
      if (err?.code === "auth/id-token-expired" || err?.code === "auth/argument-error") {
        return res.status(401).json({ error: "auth_failed" });
      }
      res.status(500).json({ error: "sync_failed" });
    }
  });

  app.get("/api/stats/:uid", async (req, res) => {
    try {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.replace("Bearer ", "");
      if (!token) return res.status(401).json({ error: "no_token" });
      const decoded = await admin.auth().verifyIdToken(token);
      if (decoded.uid !== req.params.uid) return res.status(403).json({ error: "forbidden" });
      const doc = await db.collection("userStats").doc(req.params.uid).get();
      if (!doc.exists) return res.json({});
      res.json({ id: doc.id, ...doc.data() });
    } catch (err) {
      error("Stats fetch error:", err);
      res.status(500).json({ error: "fetch_failed" });
    }
  });

  // Oyun gecmisi kaydet (Game History - logged-in users only)
  app.post("/api/game-history", async (req, res) => {
    const { token, entry } = req.body || {};
    if (!token || !entry) {
      return res.status(400).json({ error: "missing_token_or_entry" });
    }
    try {
      const decoded = await admin.auth().verifyIdToken(token);
      const historyEntry = {
        mode: entry.mode || "unknown",
        score: entry.score ?? null,
        result: entry.result || null,
        opponent: entry.opponent || null,
        createdAt: Timestamp.now()
      };
      await db.collection("gameHistory").doc(decoded.uid).collection("games").add(historyEntry);
      res.json({ success: true });
    } catch (err) {
      error("Game history save error:", err);
      res.status(401).json({ error: "auth_failed" });
    }
  });

  // Oyun gecmisini oku (Game History - logged-in users only)
  app.get("/api/game-history/:uid", async (req, res) => {
    try {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.replace("Bearer ", "");
      if (!token) return res.status(401).json({ error: "no_token" });
      const decoded = await admin.auth().verifyIdToken(token);
      if (decoded.uid !== req.params.uid) return res.status(403).json({ error: "forbidden" });
      const snapshot = await db.collection("gameHistory").doc(req.params.uid)
        .collection("games").orderBy("createdAt", "desc").limit(50).get();
      const games = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        games.push({
          id: doc.id,
          mode: data.mode,
          score: data.score,
          result: data.result,
          opponent: data.opponent,
          date: data.createdAt ? data.createdAt.toDate().toISOString() : null
        });
      });
      res.json(games);
    } catch (err) {
      error("Game history fetch error:", err);
      res.status(500).json({ error: "fetch_failed" });
    }
  });
};
