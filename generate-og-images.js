// generate-og-images.js
// Usage: node generate-og-images.js
//
// Reads public/data/teams.json + public/data/team-brand.json, downloads
// each team's real NBA logo, and composites it into a 1200x630 branded
// social-share card written to public/assets/og/<slug>.png.
//
// Uses the same SVG -> sharp -> PNG approach as server.js's
// /share/:id/image.png route, but runs once at build time (not per
// request) and embeds the team's actual logo instead of just text.
//
// Requires "sharp" (already a project dependency for server.js) and
// internet access at build time (to fetch each team's logo from
// cdn.nba.com). Re-run whenever a team's brand colors, name, or logo
// changes.

const fs = require("fs");
const path = require("path");
const https = require("https");
const sharp = require("sharp");

const TEAMS_PATH = path.join(__dirname, "public", "data", "teams.json");
const BRAND_PATH = path.join(__dirname, "public", "data", "team-brand.json");
const OUTPUT_DIR = path.join(__dirname, "public", "assets", "og");
const LOGO_BASE_URL = "https://cdn.nba.com/logos/nba";

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fetchBuffer(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`Failed to fetch ${url}: ${res.statusCode}`));
          return;
        }
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => resolve(Buffer.concat(chunks)));
      })
      .on("error", reject);
  });
}

function buildSvg(team, brand, logoDataUri) {
  const primary = brand.primary || "#ff5a1f";
  const secondary = brand.secondary || "#ff7a45";

  // Available width for the name is ~680px (460 to 1140). Longer team
  // names (e.g. "Oklahoma City Thunder", "Minnesota Timberwolves") need
  // a smaller font so they don't overflow the card's right edge.
  const nameLength = team.name.length;
  let nameFontSize = 68;
  if (nameLength > 20) nameFontSize = 48;
  else if (nameLength > 16) nameFontSize = 56;
  else if (nameLength > 12) nameFontSize = 62;

  return `
<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#12141a"/>
      <stop offset="100%" stop-color="#05060a"/>
    </linearGradient>
    <radialGradient id="glow" cx="26%" cy="50%" r="55%">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="${primary}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" />
  <rect width="1200" height="630" fill="url(#glow)" />
  <rect x="0" y="0" width="1200" height="12" fill="${primary}" />
  <rect x="0" y="618" width="1200" height="12" fill="${primary}" />
  <rect x="24" y="24" width="1152" height="582" rx="20" fill="none" stroke="${primary}" stroke-opacity="0.5" stroke-width="3"/>

  <image x="90" y="155" width="320" height="320" href="${logoDataUri}" />

  <text x="460" y="200" font-size="26" font-weight="800" fill="#9aa1ad" text-anchor="start" font-family="Segoe UI, Arial, sans-serif" letter-spacing="5">HOOPKNOWLEDGE.COM</text>
  <text x="460" y="290" font-size="${nameFontSize}" font-weight="800" fill="#f5f6f8" text-anchor="start" font-family="Segoe UI, Arial, sans-serif">${escapeXml(team.name)}</text>
  <text x="460" y="345" font-size="34" font-weight="700" fill="${secondary}" text-anchor="start" font-family="Segoe UI, Arial, sans-serif" letter-spacing="3">FAN HUB</text>
  <text x="460" y="420" font-size="28" font-weight="600" fill="#9aa1ad" text-anchor="start" font-family="Segoe UI, Arial, sans-serif">Guess the mystery player — "Who Am I?"</text>

  <rect x="460" y="470" width="290" height="70" rx="35" fill="${primary}" />
  <text x="605" y="516" font-size="30" font-weight="800" fill="#ffffff" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" letter-spacing="1">PLAY FREE →</text>
</svg>`;
}

async function build() {
  const teams = JSON.parse(fs.readFileSync(TEAMS_PATH, "utf8"));
  const brandMap = JSON.parse(fs.readFileSync(BRAND_PATH, "utf8"));

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  let written = 0;
  for (const team of teams) {
    const brand = brandMap[team.abbr];
    if (!brand || !brand.slug) {
      console.warn(`No slug for ${team.abbr}, skipping`);
      continue;
    }

    try {
      const logoUrl = `${LOGO_BASE_URL}/${team.id}/global/L/logo.svg`;
      const logoBuffer = await fetchBuffer(logoUrl);
      const logoDataUri = `data:image/svg+xml;base64,${logoBuffer.toString("base64")}`;

      const svg = buildSvg(team, brand, logoDataUri);
      const buffer = await sharp(Buffer.from(svg)).png().toBuffer();
      fs.writeFileSync(path.join(OUTPUT_DIR, `${brand.slug}.png`), buffer);
      written += 1;
      console.log(`✓ ${team.name}`);
    } catch (err) {
      console.error(`✗ Failed for ${team.abbr}:`, err.message);
    }
  }

  console.log(`\nGenerated ${written}/${teams.length} OG images in ${OUTPUT_DIR}`);
}

build();