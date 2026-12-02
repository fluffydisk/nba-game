const { db, Timestamp, FieldValue } = require("./firebase");
const { error, info } = require("./logger");
const { syncUserProfile } = require("./profiles");

async function saveOnlineMatchResult(winner, loser, winnerScore, loserScore, winTarget) {
  try {
    const now = Timestamp.now();
    const matchData = {
      winnerId: winner.uid,
      winnerUsername: winner.username,
      winnerPhotoURL: winner.photoURL || "",
      loserId: loser.uid,
      loserUsername: loser.username,
      loserPhotoURL: loser.photoURL || "",
      winnerScore,
      loserScore,
      winTarget,
      createdAt: now
    };

    const matchRef = db.collection("leaderboards").doc("online").collection("scores").doc(`${winner.uid}_${Date.now()}`);
    // TODO: 1v1 online modda da coin kazanma implementasyonu — suanda sadece Time Rush POST /api/score/timeattack uzerinden coin kazandiriyor
    const winnerStatsRef = db.collection("userStats").doc(winner.uid);
    const loserStatsRef = db.collection("userStats").doc(loser.uid);

    // Mac kaydi (This Week listesi bunu okur) ve kariyer istatistigi (All-Time
    // listesi bunu okur) artik AYNI transaction icinde yaziliyor. Biri
    // basarisiz olursa ikisi de geri aliniyor - iki liste birbirinden
    // asla sapamiyor.
    await db.runTransaction(async (tx) => {
      const [winnerDoc, loserDoc] = await Promise.all([tx.get(winnerStatsRef), tx.get(loserStatsRef)]);
      const wPrev = winnerDoc.exists ? winnerDoc.data() : {};
      const lPrev = loserDoc.exists ? loserDoc.data() : {};

      const wRoundsWon = (wPrev.roundsWon || 0) + winnerScore;
      const wRoundsLost = (wPrev.roundsLost || 0) + loserScore;
      const wPlayed = wRoundsWon + wRoundsLost;

      const lRoundsWon = (lPrev.roundsWon || 0) + loserScore;
      const lRoundsLost = (lPrev.roundsLost || 0) + winnerScore;
      const lPlayed = lRoundsWon + lRoundsLost;

      tx.set(matchRef, matchData);

      tx.set(winnerStatsRef, {
        onlineWins: FieldValue.increment(1),
        roundsWon: wRoundsWon,
        roundsLost: wRoundsLost,
        netPoints: wRoundsWon - wRoundsLost,
        winPercentage: wPlayed > 0 ? wRoundsWon / wPlayed : 0,
        lastGameAt: now
      }, { merge: true });

      tx.set(loserStatsRef, {
        onlineLosses: FieldValue.increment(1),
        roundsWon: lRoundsWon,
        roundsLost: lRoundsLost,
        netPoints: lRoundsWon - lRoundsLost,
        winPercentage: lPlayed > 0 ? lRoundsWon / lPlayed : 0,
        lastGameAt: now
      }, { merge: true });
    });

    // Kimlik (username/photoURL) SADECE users/{uid} dokumaninda tutulur.
    await Promise.all([
      syncUserProfile(winner.uid, winner.username, winner.photoURL),
      syncUserProfile(loser.uid, loser.username, loser.photoURL)
    ]);

    info(`Online match saved — winner: ${winner.username} vs loser: ${loser.username}`);
  } catch (err) {
    error("Online match save failed:", err.message);
  }
}

async function saveTimeAttackScore(uid, username, photoURL, score, coins = 0) {
  try {
    const now = Timestamp.now();
    await db.collection("leaderboards").doc("timeAttack").collection("scores").doc(`${uid}_${Date.now()}`).set({
      userId: uid,
      username,
      photoURL: photoURL || "",
      score,
      coins: coins > 0 ? coins : null,
      createdAt: now
    });

    // Kullanici istatistiklerini guncelle (username/photoURL burada TUTULMAZ)
    const statsRef = db.collection("userStats").doc(uid);
    const statsDoc = await statsRef.get();

    if (statsDoc.exists) {
      // Mevcut dokümanı güncelle
      const data = statsDoc.data();
      const currentBest = data.bestTimeAttackScore || 0;
      await statsRef.update({
        totalTimeAttackGames: FieldValue.increment(1),
        bestTimeAttackScore: score > currentBest ? score : currentBest,
        lastGameAt: now
      });
    } else {
      // Yeni doküman oluştur (increment kullanmadan direkt değerlerle)
      await statsRef.set({
        totalTimeAttackGames: 1,
        bestTimeAttackScore: score,
        lastGameAt: now
      });
    }

    await syncUserProfile(uid, username, photoURL);

    info(`TimeAttack score saved — ${username}: ${score}`);
  } catch (err) {
    error("TimeAttack score save failed:", err.message);
  }
}

// Skor kayitlarindaki username/photoURL alanlarini userStats koleksiyonundan
// GUNCEL degerlerle "join" eder. userId, tum skor/submission dokumanlarinda
// zaten mevcut (leaderboards/*/scores, challenges/*/submissions).
async function attachCurrentProfiles(scores) {
  const userIds = [...new Set(scores.map((s) => s.userId).filter(Boolean))];
  if (userIds.length === 0) return scores;

  const profileMap = new Map();
  const CHUNK = 300; // Firestore getAll() icin guvenli parca boyutu
  for (let i = 0; i < userIds.length; i += CHUNK) {
    // DUZELTME: username/photoURL SADECE "users" koleksiyonunda tutulur
    // (bkz. syncUserProfile). Burada yanlislikla "userStats" okunuyordu -
    // o koleksiyonda hic username alani yok, bu yuzden join herkes icin
    // (sadece misafirler icin degil) hep bos donuyordu.
    const chunk = userIds.slice(i, i + CHUNK).map((uid) => db.collection("users").doc(uid));
    const docs = await db.getAll(...chunk);
    docs.forEach((doc) => {
      if (doc.exists) profileMap.set(doc.id, doc.data());
    });
  }

  return scores.map((s) => {
    const current = profileMap.get(s.userId);
    // users/{uid} dokumani yoksa (silinmis hesap veya hic senkronize
    // olmamis bir misafir) satiri ASLA atlama - guvenli bir varsayilan
    // isimle All-Time / This Week listesinde tut.
    if (!current) {
      return { ...s, username: s.username || "Guest" };
    }
    return {
      ...s,
      username: current.username || s.username || "Guest",
      photoURL: current.photoURL || s.photoURL || ""
    };
  });
}

module.exports = { saveOnlineMatchResult, saveTimeAttackScore, attachCurrentProfiles };
