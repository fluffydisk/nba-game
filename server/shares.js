const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const sharp = require("sharp");
const { error } = require("./logger");

module.exports = function registerShareRoutes(app) {
  const SHARES_FILE = path.join(__dirname, "data/shares.json");

  function loadShares() {
    try {
      return JSON.parse(fs.readFileSync(SHARES_FILE, "utf-8"));
    } catch (err) {
      return {};
    }
  }

  function saveShares(shares) {
    fs.writeFileSync(SHARES_FILE, JSON.stringify(shares, null, 2));
  }

  let sharesCache = loadShares();

  function escapeXml(str) {
    return String(str).replace(/[<>&'"]/g, (c) => {
      switch (c) {
        case "<": return "&lt;";
        case ">": return "&gt;";
        case "&": return "&amp;";
        case "'": return "&apos;";
        case '"': return "&quot;";
        default: return c;
      }
    });
  }

  app.post("/api/share", (req, res) => {
    const { scoreValue, champion, scoreLabel, taunt } = req.body || {};
    if (scoreValue === undefined || scoreValue === null || String(scoreValue).trim() === "") {
      return res.status(400).json({ error: "invalid_score_value" });
    }

    const id = crypto.randomUUID();
    sharesCache[id] = {
      scoreValue: String(scoreValue).slice(0, 20),
      champion: (champion || "STREAK").toString().slice(0, 40),
      scoreLabel: (scoreLabel || "CORRECT IN A ROW").toString().slice(0, 60),
      taunt: (taunt || "").toString().slice(0, 140),
      createdAt: Date.now()
    };
    saveShares(sharesCache);

    const baseUrl = process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`;
    res.json({ id, url: `${baseUrl}/share/${id}` });
  });

  app.get("/share/:id/image.png", async (req, res) => {
    const record = sharesCache[req.params.id];
    if (!record) return res.status(404).end();

    const svg = `
<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#161a22"/>
      <stop offset="100%" stop-color="#0a0c10"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" />
  <rect x="20" y="20" width="1160" height="590" rx="24" fill="none" stroke="#e8590c" stroke-opacity="0.4" stroke-width="3"/>
  <text x="600" y="150" font-size="32" font-weight="800" fill="#9a9fab" text-anchor="middle" font-family="Segoe UI, sans-serif" letter-spacing="4">NBA CONNECT</text>
  <text x="600" y="220" font-size="28" font-weight="800" fill="#e8590c" text-anchor="middle" font-family="Segoe UI, sans-serif" letter-spacing="6">${escapeXml(record.champion)}</text>
  <text x="600" y="380" font-size="150" font-weight="800" fill="#f2f3f5" text-anchor="middle" font-family="Segoe UI, sans-serif">${escapeXml(record.scoreValue)}</text>
  <text x="600" y="440" font-size="26" font-weight="700" fill="#9a9fab" text-anchor="middle" font-family="Segoe UI, sans-serif" letter-spacing="3">${escapeXml(record.scoreLabel)}</text>
  <text x="600" y="520" font-size="28" font-weight="700" fill="#ff7b1f" text-anchor="middle" font-family="Segoe UI, sans-serif">${escapeXml(record.taunt || "")}</text>
</svg>`;

    try {
      const buffer = await sharp(Buffer.from(svg)).png().toBuffer();
      res.set("Content-Type", "image/png");
      res.set("Cache-Control", "public, max-age=86400");
      res.send(buffer);
    } catch (err) {
      error("OG image generation failed:", err);
      res.status(500).end();
    }
  });

  app.get("/share/:id", (req, res) => {
    const record = sharesCache[req.params.id];
    const baseUrl = process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`;
    const frontendUrl = process.env.FRONTEND_URL || "https://www.hoopknowledge.com";

    if (!record) return res.redirect(frontendUrl);

  // Guvenlik: bu degerler kullanicidan geliyor (/api/share, kimlik dogrulamasiz).
    // HTML'e basilmadan once MUTLAKA escape edilmeli (stored XSS).
    const title = escapeXml(`${record.scoreValue} ${record.champion} — NBA Connect 🏀`);
    const description = escapeXml(record.taunt || "Can you beat this?");
    const imageUrl = escapeXml(`${baseUrl}/share/${req.params.id}/image.png`);
    const safeFrontendUrl = escapeXml(frontendUrl);

    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${imageUrl}">
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${imageUrl}">
  <meta http-equiv="refresh" content="0; url=${safeFrontendUrl}">
  <style>
    body { background:#0f1115; color:#f2f3f5; font-family: system-ui, sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; text-align:center; }
    a { color:#e8590c; }
  </style>
</head>
<body>
  <div>
    <img src="${imageUrl}" alt="${title}" style="max-width:360px;width:100%;border-radius:14px;">
    <p>${description}</p>
    <p><a href="${safeFrontendUrl}">NBA Bağlantı'yı oyna →</a></p>
  </div>
</body>
</html>`);
  });
};
