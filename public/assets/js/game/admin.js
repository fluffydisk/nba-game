import { SERVER_URL } from "./catalog.js";

export function createAdminDashboard({ auth, changeScreen }) {
  // ==========================================
  // ADMIN ANALYTICS DASHBOARD
  // ==========================================
  const adminDashboardBackBtn = document.getElementById("admin-dashboard-back-btn");
  const adminDashboardStatus = document.getElementById("admin-dashboard-status");
  const adminActiveUsersValue = document.getElementById("admin-active-users-value");
  const adminTotalUsersValue = document.getElementById("admin-total-users-value");
  const adminConversionRateValue = document.getElementById("admin-conversion-rate-value");
  const adminDatePicker = document.getElementById("admin-date-picker");
  const adminRefreshBtn = document.getElementById("admin-refresh-btn");
  let adminHourlyChartInstance = null;
  let adminSourceChartInstance = null;
  let adminGameModeChartInstance = null;
  let adminLivePollTimer = null; // cheap: activeUsers only, no Firestore reads

  function getTodayIsoDate() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  if (adminDatePicker) {
    adminDatePicker.addEventListener("change", () => loadAdminAnalytics());
  }
  if (adminRefreshBtn) {
    adminRefreshBtn.addEventListener("click", () => loadAdminAnalytics());
  }

  function openAdminDashboard() {
    const user = auth.currentUser;
    if (!user || user.isAnonymous) {
      changeScreen("start-screen"); // instant redirect, fail closed
      return;
    }
    changeScreen("admin-dashboard-screen");
    if (adminDatePicker && !adminDatePicker.value) adminDatePicker.value = getTodayIsoDate();
    loadAdminAnalytics();
    startAdminLivePolling();
  }

  function closeAdminDashboard() {
    stopAdminLivePolling();
    changeScreen("start-screen");
  }

  if (adminDashboardBackBtn) {
    adminDashboardBackBtn.addEventListener("click", closeAdminDashboard);
  }

  function startAdminLivePolling() {
    stopAdminLivePolling();
    adminLivePollTimer = setInterval(async () => {
      if (!document.getElementById("admin-dashboard-screen")?.classList.contains("active")) {
        stopAdminLivePolling();
        return;
      }
      const user = auth.currentUser;
      if (!user) {
        stopAdminLivePolling();
        return;
      }
      try {
        // /api/admin/* is guarded server-side (requireAdmin), so every call
        // here - even this "cheap" one - needs a fresh Bearer token.
        const token = await user.getIdToken();
        const res = await fetch(`${SERVER_URL}/api/admin/live`, {
          headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.status === 401 || res.status === 403) {
          stopAdminLivePolling();
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (adminActiveUsersValue) adminActiveUsersValue.textContent = String(data.activeUsers ?? 0);
      } catch (err) {
        // silent - this is a cosmetic live counter, not the main data load
      }
    }, 5000);
  }

  function stopAdminLivePolling() {
    if (adminLivePollTimer) clearInterval(adminLivePollTimer);
    adminLivePollTimer = null;
  }

  async function loadAdminAnalytics() {
    const user = auth.currentUser;
    if (!user) return;
    if (adminDashboardStatus) adminDashboardStatus.textContent = "Loading…";

    try {
      // getIdToken(true) forces a fresh token so a just-revoked admin can't
      // keep using a cached one to view the panel.
      const token = await user.getIdToken(true);
      const chosenDate = adminDatePicker?.value || getTodayIsoDate();
      const res = await fetch(`${SERVER_URL}/api/admin/analytics?date=${encodeURIComponent(chosenDate)}`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.status === 403) {
        if (adminDashboardStatus) adminDashboardStatus.textContent = "Not authorized.";
        stopAdminLivePolling();
        return;
      }
      if (!res.ok) throw new Error(`status_${res.status}`);
      const data = await res.json();
      renderAdminDashboard(data);
      if (adminDashboardStatus) adminDashboardStatus.textContent = "";
    } catch (err) {
      console.error("Admin analytics load error:", err);
      if (adminDashboardStatus) adminDashboardStatus.textContent = "Couldn't load analytics.";
    }
  }

  function renderAdminDashboard(data) {
    if (adminActiveUsersValue) adminActiveUsersValue.textContent = String(data.activeUsers ?? 0);
    if (adminTotalUsersValue) adminTotalUsersValue.textContent = String(data.totalRegisteredUsers ?? 0);
    if (adminConversionRateValue) adminConversionRateValue.textContent = `${data.conversionRate ?? 0}%`;

    const hourlyTitleEl = document.querySelector('#admin-hourly-chart')?.closest(".admin-chart-panel")?.querySelector(".admin-chart-title");
    const sourceTitleEl = document.querySelector('#admin-source-chart')?.closest(".admin-chart-panel")?.querySelector(".admin-chart-title");
    if (hourlyTitleEl) hourlyTitleEl.textContent = `Hourly Peak Traffic (${data.selectedDate || ""})`;
    if (sourceTitleEl) sourceTitleEl.textContent = `Traffic Source Breakdown (${data.selectedDate || ""})`;

    if (typeof Chart === "undefined") return; // CDN script still loading/blocked

    const accent = "#ff5a1f";
    const gridColor = "rgba(255,255,255,0.06)";
    const textColor = "#8f9096";

    // --- Hourly Peak Traffic ---
    const hourly = Array.isArray(data.hourlyDistribution) ? data.hourlyDistribution : new Array(24).fill(0);
    const hourLabels = Array.from({ length: 24 }, (_, h) => `${h}:00`);
    if (adminHourlyChartInstance) adminHourlyChartInstance.destroy();
    adminHourlyChartInstance = new Chart(document.getElementById("admin-hourly-chart"), {
      type: "line",
      data: {
        labels: hourLabels,
        datasets: [{
          label: "Visits",
          data: hourly,
          borderColor: accent,
          backgroundColor: "rgba(255,90,31,0.18)",
          fill: true,
          tension: 0.35,
          pointRadius: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: textColor, maxRotation: 0, autoSkip: true }, grid: { color: gridColor } },
          y: { ticks: { color: textColor, precision: 0 }, grid: { color: gridColor }, beginAtZero: true }
        }
      }
    });

    // --- Traffic Source Breakdown ---
    const referrals = data.referrals || {};
    const sourceLabels = Object.keys(referrals);
    const sourceValues = sourceLabels.map((k) => referrals[k] || 0);
    const sourceColors = ["#ff5a1f", "#ff7a45", "#8f9096", "#3fb950", "#f85149", "#6b8cff", "#c084fc", "#5a5c62"];
    if (adminSourceChartInstance) adminSourceChartInstance.destroy();
    adminSourceChartInstance = new Chart(document.getElementById("admin-source-chart"), {
      type: "doughnut",
      data: {
        labels: sourceLabels,
        datasets: [{ data: sourceValues, backgroundColor: sourceColors, borderColor: "#17181b", borderWidth: 2 }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { color: textColor, boxWidth: 12 } } }
      }
    });

    // --- Game Mode Popularity ---
    const modes = data.gameModes || {};
    if (adminGameModeChartInstance) adminGameModeChartInstance.destroy();
    adminGameModeChartInstance = new Chart(document.getElementById("admin-gamemode-chart"), {
      type: "bar",
      data: {
        labels: ["Time Rush", "1v1 Matches", "Challenges"],
        datasets: [{
          data: [modes.time_rush || 0, modes.one_vs_one || 0, modes.challenges || 0],
          backgroundColor: accent,
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: textColor }, grid: { display: false } },
          y: { ticks: { color: textColor, precision: 0 }, grid: { color: gridColor }, beginAtZero: true }
        }
      }
    });
  }

  return openAdminDashboard;
}
