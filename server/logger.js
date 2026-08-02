// server/logger.js
// Minimal leveled logger for the Node backend.
// Levels: debug(10) < info(20) < warn(30) < error(40)
// The threshold is controlled by the LOG_LEVEL env var (default "info").
// Every line is prefixed with an ISO timestamp and the level name.
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

const configured = String(process.env.LOG_LEVEL || "info").toLowerCase();
const threshold =
  LEVELS[configured] !== undefined ? LEVELS[configured] : LEVELS.info;

function write(level, ...args) {
  if (LEVELS[level] < threshold) return;
  const prefix = `${new Date().toISOString()} [${level.toUpperCase()}]`;
  if (level === "error") console.error(prefix, ...args);
  else if (level === "warn") console.warn(prefix, ...args);
  else console.log(prefix, ...args);
}

module.exports = {
  debug: (...args) => write("debug", ...args),
  info: (...args) => write("info", ...args),
  warn: (...args) => write("warn", ...args),
  error: (...args) => write("error", ...args)
};
