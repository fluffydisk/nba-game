// ==========================================
// SOUND MODULE (Web Audio API — zorluğa özel chime tonları)
// ==========================================
const SFX_MUTED_KEY = "nbaConnectSfxMuted";
let sfxMuted = localStorage.getItem(SFX_MUTED_KEY) === "1";
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { return null; }
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

const soundToggleBtn = document.getElementById("sound-toggle-btn");
const soundToggleIcon = soundToggleBtn ? soundToggleBtn.querySelector(".sound-toggle-icon") : null;

function updateSoundToggleUI() {
  if (!soundToggleBtn || !soundToggleIcon) return;
  soundToggleBtn.classList.toggle("sound-muted", sfxMuted);
  soundToggleBtn.setAttribute("aria-pressed", sfxMuted ? "true" : "false");
  soundToggleBtn.setAttribute("aria-label", sfxMuted ? t("game.soundOn") : t("game.soundOff"));
  soundToggleIcon.textContent = sfxMuted ? "🔇" : "🔊";
}

function toggleSfx() {
  sfxMuted = !sfxMuted;
  localStorage.setItem(SFX_MUTED_KEY, sfxMuted ? "1" : "0");
  updateSoundToggleUI();
  if (sfxMuted) {
    if (audioCtx && audioCtx.state === "running") audioCtx.suspend();
  } else {
    getAudioCtx();
    playSoftTick(261.63, 0.05, 0.09); // sesin tekrar açıldığını bildiren yumuşak onay sesi
  }
}

if (soundToggleBtn) {
  soundToggleBtn.addEventListener("click", toggleSfx);
}
updateSoundToggleUI();

function playTones(notes, duration = 0.18, volume = 0.18, timing = 0.13) {
  if (sfxMuted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = t0 + i * timing;
    const d = duration;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + d);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + d);
  });
}

// Zorluk seviyesine göre farklı zafer arpeji
export function playCorrect(difficulty) {
  if (difficulty === "hard") playTones([523.25, 659.25, 783.99, 1046.5], 0.22, 0.22, 0.1);
  else if (difficulty === "medium") playTones([523.25, 659.25], 0.18, 0.2, 0.13);
  else playTones([523.25], 0.2, 0.18);
}
export function playWrong() { playTones([196, 130.81], 0.16, 0.12, 0.14); }

// Yumuşak, rahatsız etmeyen düşük frekanslı "tık" sesi
function playSoftTick(freq = 220, volume = 0.03, duration = 0.07) {
  if (sfxMuted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration);
}

// Her saniye: alçak ve sessiz (önceki keskin 880Hz beep'in yerine)
export function playCountdownTick() { playSoftTick(196, 0.028, 0.07); }
// Son 5 saniye: hafifçe fark edilir ama yine de yumuşak ikili vuruş
export function playCountdownFinal() {
  playSoftTick(261.63, 0.045, 0.09);
  setTimeout(() => playSoftTick(261.63, 0.045, 0.09), 130);
}
export function playSeriesWin() { playTones([587.33, 739.99, 880, 1174.66], 0.2, 0.2, 0.11); }
export function playSeriesLose() { playTones([261.63, 196, 130.81], 0.22, 0.12, 0.15); }
