const { initializeApp, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp, FieldValue } = require("firebase-admin/firestore");
const { debug, info, warn, error } = require("./logger");
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
const firebaseApp = initializeApp({ credential: cert(serviceAccount) });
const admin = {
  auth: () => getAuth(firebaseApp),
  firestore: () => getFirestore(firebaseApp)
};
const db = admin.firestore();

async function getVerifiedUser(token) {
  const decoded = await admin.auth().verifyIdToken(token);
  const userRecord = await admin.auth().getUser(decoded.uid);
  const username = String(userRecord.displayName || decoded.email?.split("@")[0] || "Guest").trim();
  const photoURL = String(userRecord.photoURL || "").trim();
  return { decoded, userRecord, username, photoURL };
}

async function requireAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ error: "no_token" });

    const decoded = await admin.auth().verifyIdToken(token);
    const userDoc = await db.collection("users").doc(decoded.uid).get();
    const isAdmin = userDoc.exists && userDoc.data().isAdmin === true;

    if (!isAdmin) {
      warn(`Admin guard: denied uid=${decoded.uid} on ${req.method} ${req.path}`);
      return res.status(403).json({ error: "forbidden" });
    }

    req.adminUid = decoded.uid;
    next();
  } catch (err) {
    error("Admin guard error:", err.message);
    res.status(401).json({ error: "auth_failed" });
  }
}

module.exports = { admin, db, Timestamp, FieldValue, getVerifiedUser, requireAdmin };
