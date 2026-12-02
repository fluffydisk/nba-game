const { db, Timestamp } = require("./firebase");

// Kullanicinin GUNCEL kimligini (username/photoURL) tek yerde, users/{uid} dokumaninda
// tutar. Leaderboard join'inin okudugu TEK kaynak budur.
async function syncUserProfile(uid, username, photoURL) {
  const userRef = db.collection("users").doc(uid);

  const payload = {
    username: username || "",
    usernameNormalized: String(username || "").trim().toLowerCase(),
    photoURL: photoURL || "",
    updatedAt: Timestamp.now()
  };

  const existing = await userRef.get();
  if (!existing.exists) {
    payload.isAdmin = false;
  }

  await userRef.set(payload, { merge: true });
}

module.exports = { syncUserProfile };
