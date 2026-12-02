import { SERVER_URL } from "./catalog.js";
import { escapeHtml } from "./presentation.js";

export function createGameHistory(auth) {
  // ==========================================
  // GAME HISTORY - DUAL STORAGE ROUTER
  // ==========================================
  const GUEST_HISTORY_KEY = "guestGameHistory";

  async function saveGameToHistory(entry) {
    const user = auth.currentUser;
    const fullEntry = { ...entry, date: new Date().toISOString() };

    if (user && !user.isAnonymous) {
      try {
        const token = await user.getIdToken();
        await fetch(`${SERVER_URL}/api/game-history`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, entry: fullEntry })
        });
      } catch (err) {
        console.error("[GameHistory] Server save error:", err);
      }
    } else {
      try {
        const existing = JSON.parse(localStorage.getItem(GUEST_HISTORY_KEY) || "[]");
        existing.unshift(fullEntry);
        localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(existing.slice(0, 100)));
      } catch (err) {
        console.error("[GameHistory] Guest local save error:", err);
      }
    }
  }

  // ==========================================
  // ISTATISTIKLERIM
  // ==========================================
  async function loadGameHistory() {
    const container = document.getElementById("mystats-content");
    if (!container) return;
    container.innerHTML = `<p class="mystats-loading">${t("common.loading") || "Loading..."}</p>`;

    const user = auth.currentUser;
    const isGuest = !user || user.isAnonymous;
    let history = [];

    if (isGuest) {
      try {
        history = JSON.parse(localStorage.getItem(GUEST_HISTORY_KEY) || "[]");
      } catch (err) {
        console.error("[GameHistory] Guest local read error:", err);
        history = [];
      }
    } else {
      try {
        const token = await user.getIdToken();
        const res = await fetch(`${SERVER_URL}/api/game-history/${user.uid}`, {
          headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) {
          history = await res.json();
        } else {
          console.error("[GameHistory] Fetch failed:", res.status);
        }
      } catch (err) {
        console.error("[GameHistory] Fetch error:", err);
      }
    }

    const guestWarningHtml = isGuest
      ? `<div class="guest-history-warning">
           <i data-lucide="alert-triangle"></i>
           <p>${t("mystats.guestWarning")}</p>
         </div>`
      : "";

    if (!history || history.length === 0) {
      container.innerHTML = `${guestWarningHtml}<p class="mystats-empty">${t("mystats.noData")}</p>`;
      document.dispatchEvent(new Event("lucide:refresh"));
      return;
    }

    const rows = history.map((g) => {
      const dateStr = g.date ? new Date(g.date).toLocaleDateString() : "";
      const modeLabel = g.mode === "timeAttack" ? t("mystats.timeAttackGames")
        : g.mode === "online" ? t("mystats.onlineGames")
        : (g.mode || "");
      const resultLabel = g.result === "win"
        ? `<span class="history-result win">${t("mystats.wins")}</span>`
        : g.result === "loss"
        ? `<span class="history-result loss">${t("mystats.losses")}</span>`
        : "";
      return `
        <div class="history-row">
          <div class="history-row-mode">${escapeHtml(modeLabel)}</div>
          <div class="history-row-score">${escapeHtml(g.score ?? "-")}</div>
          ${resultLabel}
          <div class="history-row-date">${dateStr}</div>
        </div>`;
    }).join("");

    container.innerHTML = `${guestWarningHtml}<div class="history-list">${rows}</div>`;
    document.dispatchEvent(new Event("lucide:refresh"));
  }

  return { loadGameHistory, saveGameToHistory };
}
