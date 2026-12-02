function getIsoWeek(date) {
  const t = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = (t.getUTCDay() + 6) % 7; // Pazartesi=0 ... Pazar=6
  t.setUTCDate(t.getUTCDate() - day + 3); // icinde bulunulan haftanin Persembe'ye git
  const firstThursday = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round((t - firstThursday) / (7 * 24 * 3600 * 1000));
  return { year: t.getUTCFullYear(), week };
}

function buildPublicUserId(uid) {
  const source = String(uid || "");
  if (!source) return "00000000";
  let hash = 0;
  for (let i = 0; i < source.length; i++) {
    hash = ((hash * 31) + source.charCodeAt(i)) % 100000000;
  }
  return String(hash).padStart(8, "0");
}

function isGuestStyleName(name) {
  const normalized = String(name || "").trim().toLowerCase();
  return normalized === "guest" || normalized === "misafir" || /^guest\d{2,}$/.test(normalized) || /^misafir\d{2,}$/.test(normalized);
}

module.exports = { getIsoWeek, buildPublicUserId, isGuestStyleName };
