const fs = require("node:fs");
const path = require("node:path");

const playersDataPath = path.join(__dirname, "data", "master-players.json");
const teamsPath = path.join(__dirname, "data", "teams.json");
const playersData = JSON.parse(fs.readFileSync(playersDataPath, "utf8"));
const teamsData = JSON.parse(fs.readFileSync(teamsPath, "utf8"));

function normalizeText(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

module.exports = { playersDataPath, teamsPath, playersData, teamsData, normalizeText };
