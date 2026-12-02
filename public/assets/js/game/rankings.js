import { SERVER_URL } from "./catalog.js";
import { escapeHtml, getUserInitials } from "./presentation.js";

export function createRankings(auth) {
  // ==========================================
  // LIDERLIK TABLOSU
  // ==========================================
  let currentLeaderboardTimeframe = "weekly";
  const LEADERBOARD_MODES = ["timeAttack", "online"];

  // t() bulamadigi anahtar icin anahtarin KENDISINI dondurur (truthy string),
  // bu yuzden "t(key) || fallback" deseni asla devreye girmezdi. Cevrilmemis
  // durumu t(key) === key kontroluyle ayirt ediyoruz.
  function tOrFallback(key, fallback) {
    const value = t(key);
    return value === key ? fallback : value;
  }

  document.querySelectorAll(".leaderboard-timeframe-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".leaderboard-timeframe-btn").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      currentLeaderboardTimeframe = btn.getAttribute("data-lb-timeframe") || "weekly";
      loadAllLeaderboards();
    });
  });

  function loadAllLeaderboards() {
    // Ekran her acildiginda aktif dili bu bolume tazeden uygula; olasi bir
    // render/race gecikmesinden dolayi eski dilin yapisik kalmasini engeller.
    if (typeof applyStaticTranslations === "function") applyStaticTranslations();
    LEADERBOARD_MODES.forEach((mode) => loadLeaderboard(mode, currentLeaderboardTimeframe));
  }

  async function loadLeaderboard(mode, timeframe = currentLeaderboardTimeframe) {
    const container = document.getElementById(`leaderboard-content-${mode}`);
    if (!container) return;
    container.innerHTML = `<div class="leaderboard-skeleton" aria-hidden="true">${Array(5).fill('<div class="leaderboard-skeleton-row"><span class="sk sk-rank"></span><span class="sk sk-avatar"></span><span class="sk sk-name"></span><span class="sk sk-score"></span></div>').join('')}</div>`;

    try {
      const res = await fetch(`${SERVER_URL}/api/leaderboard/${mode}?limit=50&timeframe=${timeframe}&_cb=${Date.now()}`);
      if (!res.ok) throw new Error("fetch_failed");
      const scores = await res.json();

      if (!scores || scores.length === 0) {
        const emptyMsg = timeframe === "weekly"
          ? tOrFallback("leaderboard.playToGetPlaced", "Play a game to get placed on the list! 🚀")
          : tOrFallback("leaderboard.noData", "No scores yet. Play a game!");
        container.innerHTML = `<p class="leaderboard-empty">${emptyMsg}</p>`;
        return;
      }

      const sorted = mode === "timeAttack"
        ? [...scores].sort((a, b) => (b.score || 0) - (a.score || 0))
        : [...scores].sort((a, b) => (b.netPoints || 0) - (a.netPoints || 0) || (b.winPercentage || 0) - (a.winPercentage || 0));

      const topScores = sorted.slice(0, 100);

      let motivationHtml = "";
      if (topScores.length > 0 && topScores.length <= 3) {
        const topEntry = topScores[0];
        const topValue = mode === "timeAttack" ? (topEntry.score || 0) : (topEntry.netPoints || 0);
        const target = topValue + 1;
        const template = tOrFallback("leaderboard.beatTopScore", "Score {score} to be top of the list! 🏆");
        motivationHtml = `<p class="leaderboard-motivation">${template.replace("{score}", target)}</p>`;
      }

      let html = motivationHtml + '<ul class="leaderboard-list">';
      topScores.forEach((entry, i) => {
        const rank = i + 1;
        const rankClass = rank <= 3 ? ` top-${rank}` : "";
        const isYou = auth.currentUser && entry.userId === auth.currentUser.uid;
        const username = escapeHtml(entry.username || entry.winnerUsername || t("auth.guestNameFallback"));
        const photoURL = entry.photoURL || entry.winnerPhotoURL || "";
        const displayScore = mode === "timeAttack" ? (entry.score || 0) : `${entry.roundsWon || 0} - ${entry.roundsLost || 0}`;
        const netPointsLabel = mode === "timeAttack" ? "" : `<span class="leaderboard-score-sub">${(entry.netPoints || 0) >= 0 ? '+' : ''}${entry.netPoints || 0} NET</span>`;

        html += `<li class="leaderboard-item${isYou ? ' is-you' : ''}">
          <span class="leaderboard-rank${rankClass}">${rank}</span>
          <span class="leaderboard-player">
            <span class="leaderboard-avatar${photoURL ? ' has-photo' : ''}"${photoURL ? ` style="background-image:url('${escapeHtml(photoURL)}')"` : ''}>${photoURL ? '' : escapeHtml(getUserInitials(username))}</span>
            <span class="leaderboard-username">${username}</span>
          </span>
          <span class="leaderboard-score-wrap">
            <span class="leaderboard-score">${displayScore}</span>
            ${netPointsLabel}
          </span>
        </li>`;
      });
      html += '</ul>';
      container.innerHTML = html;
    } catch (err) {
      console.error("Leaderboard load error:", err);
      container.innerHTML = `<p class="leaderboard-empty">${t("leaderboard.noData")}</p>`;
    }
  }

  return loadAllLeaderboards;
}
