// generate-sitemap.js
// Usage: node generate-sitemap.js
// Reads data/teams.json + data/team-brand.json and writes public/sitemap.xml.
// Re-run this any time a team is added/renamed, or hook it into your deploy script.

const fs = require("fs");
const path = require("path");

const BASE_URL = "https://www.hoopknowledge.com";
const TEAMS_PATH = path.join(__dirname, "public", "data", "teams.json");
const BRAND_PATH = path.join(__dirname, "public", "data", "team-brand.json");
const OUTPUT_PATH = path.join(__dirname, "public", "sitemap.xml");

function build() {
  const teams = JSON.parse(fs.readFileSync(TEAMS_PATH, "utf8"));
  const brand = JSON.parse(fs.readFileSync(BRAND_PATH, "utf8"));
  const today = new Date().toISOString().slice(0, 10);

  const urls = [
    { loc: `${BASE_URL}/`, priority: "1.0", changefreq: "daily" },
    { loc: `${BASE_URL}/teams`, priority: "0.9", changefreq: "weekly" }
  ];

  teams.forEach((team) => {
    const slug = brand[team.abbr] && brand[team.abbr].slug;
    if (!slug) {
      console.warn(`No slug found for ${team.abbr} — skipping`);
      return;
    }
    urls.push({ loc: `${BASE_URL}/${slug}`, priority: "0.8", changefreq: "weekly" });
  });

  const body = urls
    .map(
      (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;

  fs.writeFileSync(OUTPUT_PATH, xml, "utf8");
  console.log(`sitemap.xml written with ${urls.length} URLs -> ${OUTPUT_PATH}`);
}

build();
