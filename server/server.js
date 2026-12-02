const express = require("express");
const compression = require("compression");
const http = require("node:http");
const { Server } = require("socket.io");
const { requireAdmin } = require("./firebase");
const { info } = require("./logger");
const registerPlayerRoutes = require("./players");
const registerMultiplayer = require("./multiplayer");
const registerAccountRoutes = require("./accounts");
const registerRankingRoutes = require("./rankings");
const registerAnalyticsRoutes = require("./analytics");
const registerShareRoutes = require("./shares");

const ALLOWED_ORIGINS = [
  "https://hoopknowledge.com",
  "https://www.hoopknowledge.com",
  "http://localhost:5000",
  "http://127.0.0.1:5000"
];

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: ALLOWED_ORIGINS },
  pingInterval: 10000,
  pingTimeout: 8000
});

app.use(compression());
app.use(express.json());
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.use("/api/admin", requireAdmin);
app.get("/healthz", (_req, res) => res.json({ status: "ok" }));
registerPlayerRoutes(app);
registerMultiplayer(io);
registerAccountRoutes(app);
registerRankingRoutes(app);
registerAnalyticsRoutes(app, io);
registerShareRoutes(app);

const port = process.env.PORT || 3000;
server.listen(port, "0.0.0.0", () => info(`Server listening on port ${port}`));
