// generate-team-pages.js
// Usage: node generate-team-pages.js
//
// Reads public/team-hub.html as a template and public/data/teams.json +
// public/data/team-brand.json, then writes one fully-baked static HTML
// file per team to public/<slug>.html (e.g. public/losangeleslakers.html).
//
// Why: team-hub.html currently sets its <title>/meta/canonical/JSON-LD via
// team-hub.js at runtime. That works fine for Google (which executes JS)
// but NOT for social link-preview bots (Facebook, Twitter, Discord,
// WhatsApp, iMessage) which only read the raw HTML. Baking the real values
// into the HTML at build time fixes previews for every crawler, not just
// Google, while keeping the exact same URLs (/losangeleslakers etc.) and
// the exact same page behavior for real visitors (team-hub.js still runs
// and still does everything it did before).
//
// Re-run this whenever a team is added/removed/renamed, same cadence as
// generate-sitemap.js. Safe to run repeatedly — it always overwrites.

const fs = require("fs");
const path = require("path");

const BASE_URL = "https://hoopknowledge.com";
const TEMPLATE_PATH = path.join(__dirname, "public", "team-hub.html");
const TEAMS_PATH = path.join(__dirname, "public", "data", "teams.json");
const BRAND_PATH = path.join(__dirname, "public", "data", "team-brand.json");
const OUTPUT_DIR = path.join(__dirname, "public");

const LOGO_BASE_URL = "https://cdn.nba.com/logos/nba";

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function build() {
  const template = fs.readFileSync(TEMPLATE_PATH, "utf8");
  const teams = JSON.parse(fs.readFileSync(TEAMS_PATH, "utf8"));
  const brand = JSON.parse(fs.readFileSync(BRAND_PATH, "utf8"));

  let written = 0;

  teams.forEach((team) => {
    const teamBrand = brand[team.abbr];
    if (!teamBrand || !teamBrand.slug) {
      console.warn(`No slug for ${team.abbr}, skipping`);
      return;
    }

    const slug = teamBrand.slug;
    const pageUrl = `${BASE_URL}/${slug}`;
    const pageTitle = `${team.name} Fan Hub | hoopknowledge.com`;
    const pageDescription = `Guess the mystery ${team.name} player from their career journey on hoopknowledge.com.`;
    const teamLogoUrl = `${LOGO_BASE_URL}/${team.id}/global/L/logo.svg`;
    const ogImageUrl = `${BASE_URL}/assets/og/${slug}.png`;

    const jsonLd = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Game",
      "name": `${team.name} Fan Hub – Who Am I?`,
      "url": pageUrl,
      "description": pageDescription,
      "isPartOf": {
        "@type": "WebSite",
        "name": "hoopknowledge.com",
        "url": `${BASE_URL}/`
      }
    });

    let html = template;

    // Title
    html = html.replace(
      /<title>.*?<\/title>/,
      `<title>${escapeHtml(pageTitle)}</title>`
    );

    // Description meta (team-hub.html doesn't have one yet — insert after viewport)
    if (/<meta name="description"/.test(html)) {
      html = html.replace(
        /<meta name="description"[^>]*>/,
        `<meta name="description" content="${escapeHtml(pageDescription)}">`
      );
    } else {
      html = html.replace(
        /(<meta name="viewport"[^>]*>\s*)/,
        `$1<meta name="description" content="${escapeHtml(pageDescription)}">\n  `
      );
    }

    // Insert canonical + OG + Twitter + JSON-LD right before </head>
    const headInjection = `
  <link rel="canonical" href="${pageUrl}">
  <meta property="og:title" content="${escapeHtml(pageTitle)}">
  <meta property="og:description" content="${escapeHtml(pageDescription)}">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:image" content="${ogImageUrl}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="hoopknowledge.com">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}">
  <meta name="twitter:description" content="${escapeHtml(pageDescription)}">
  <script type="application/ld+json">${jsonLd}</script>
</head>`;
    html = html.replace(/<\/head>/, headInjection);

    // Tag <body> with the resolved team abbreviation so team-hub.js can
    // read it directly instead of re-deriving the team from the URL path.
    html = html.replace(
      /<body class="team-hub-page">/,
      `<body class="team-hub-page" data-team-abbr="${team.abbr}">`
    );

    fs.writeFileSync(path.join(OUTPUT_DIR, `${slug}.html`), html, "utf8");
    written += 1;
  });

  console.log(`Generated ${written} static team pages in ${OUTPUT_DIR}`);
}

build();