function initializeCookieNotice() {
  const banner = document.getElementById("cookie-consent-banner");
  const dismiss = document.getElementById("cookie-consent-ok");
  if (!banner || !dismiss) return;

  const key = "nba-connect-cookie-notice-dismissed";
  banner.hidden = Boolean(localStorage.getItem(key));
  dismiss.addEventListener("click", () => {
    localStorage.setItem(key, "1");
    banner.hidden = true;
  });
}

function refreshIcons() {
  window.lucide?.createIcons();
}

initializeCookieNotice();
refreshIcons();
document.addEventListener("lucide:refresh", refreshIcons);
