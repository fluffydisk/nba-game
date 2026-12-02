export function escapeHtml(str) {
  const s = String(str ?? "");
  const div = document.createElement("div");
  div.textContent = s;
  return div.innerHTML.replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function getUserInitials(displayName) {
  const ascii = String(displayName || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim();
  const parts = ascii.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  const compact = ascii.replace(/\s+/g, "");
  return (compact.slice(0, 2) || "GU").toUpperCase();
}
