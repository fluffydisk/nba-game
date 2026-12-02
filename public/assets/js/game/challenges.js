import { LOGO_BASE_URL, PLAYERS_API_URL, SERVER_URL, normalizeText } from "./catalog.js";
import { getUserInitials } from "./presentation.js";
import { playCorrect, playWrong } from "./sound.js";

export function createChallenges({ auth, changeScreen, getTeams, playersData, searchPlayerSuggestions }) {
  // ==========================================
  // GOREVLER (CHALLENGES)
  // ==========================================
  let currentChallengeType = "daily";

  document.querySelectorAll(".challenges-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".challenges-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      const type = tab.getAttribute("data-challenge-tab") || "daily";
      currentChallengeType = type;
      loadChallenges(type);
    });
  });

  // Gunluk ve haftalik challenge pair'leri
  function getChallengePair(type) {
    const teamsData = getTeams();
    if (!teamsData || teamsData.length < 2) return null;
    const now = new Date();
    // ISO 8601 hafta numarasi (server ile ayni mantik)
    const iso = getIsoWeek(now);
    const dateSeed = type === "daily"
      ? `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`
      : `${iso.year}-W${iso.week}`;

    let hash = 0;
    for (let i = 0; i < dateSeed.length; i++) {
      hash = ((hash * 31) + dateSeed.charCodeAt(i)) % 100000;
    }

    const teamAIdx = hash % teamsData.length;
    const teamBIdx = (hash * 7 + 13) % teamsData.length;

    if (teamAIdx === teamBIdx) {
      return [teamsData[teamAIdx], teamsData[(teamBIdx + 1) % teamsData.length]];
    }
    return [teamsData[teamAIdx], teamsData[teamBIdx]];
  }

  // Challenge'da bu ikili icin kac oyuncu bulunabilir? (server-side, küçük yük)
  async function countPlayersForPair(teamA, teamB) {
    try {
      const res = await fetch(
        `${PLAYERS_API_URL}/api/players/count?teamA=${encodeURIComponent(teamA.abbr)}&teamB=${encodeURIComponent(teamB.abbr)}`
      );
      if (!res.ok) return 0;
      const data = await res.json();
      return typeof data.count === "number" ? data.count : 0;
    } catch (err) {
      console.warn("Player count fetch failed:", err);
      return 0;
    }
  }

  // Challenge icin kac saniye kaldi?
  function getChallengeCountdown(type) {
    const now = new Date();
    if (type === "daily") {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      return Math.floor((tomorrow - now) / 1000);
    } else {
      // Haftalik: Pazar gunu sonu
      const endOfWeek = new Date(now);
      endOfWeek.setDate(endOfWeek.getDate() + (7 - endOfWeek.getDay()));
      endOfWeek.setHours(23, 59, 59, 999);
      return Math.floor((endOfWeek - now) / 1000);
    }
  }

  // ISO 8601 hafta numarasi (server getIsoWeek ile ayni)
  function getIsoWeek(date) {
    const t = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = (t.getUTCDay() + 6) % 7;
    t.setUTCDate(t.getUTCDate() - day + 3);
    const firstThursday = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    const week = 1 + Math.round((t - firstThursday) / (7 * 24 * 3600 * 1000));
    return { year: t.getUTCFullYear(), week };
  }


  async function loadChallenges(type = currentChallengeType) {
    currentChallengeType = type;
    const container = document.getElementById("challenge-content");
    if (!container) return;
    container.innerHTML = `<p class="challenge-loading">${t("common.loading") || "Loading..."}</p>`;

    const pair = getChallengePair(type);
    if (!pair) {
      container.innerHTML = `<p class="challenge-loading">${t("game.dataError")}</p>`;
      return;
    }

    const [teamA, teamB] = pair;
    const totalPlayers = await countPlayersForPair(teamA, teamB);
    const countdown = getChallengeCountdown(type);
    const hours = Math.floor(countdown / 3600);
    const mins = Math.floor((countdown % 3600) / 60);

    // Kullanicinin daha once skor gonderip gondermedigini kontrol et
    const user = auth.currentUser;
    let userSubmitted = false;
    if (user && !user.isAnonymous) {
      const storageKey = `challenge_${type}_${user.uid}`;
      userSubmitted = localStorage.getItem(storageKey) === "true";
    }

    const submitBtnHtml = userSubmitted
      ? `<div class="challenge-submitted-badge">${t("challenges.alreadySubmitted")}</div>`
      : `<button class="btn btn-primary challenge-submit-btn" id="challenge-play-btn" data-i18n="challenges.submitScore">${t("challenges.submitScore")}</button>`;

    container.innerHTML = `
      <div class="challenge-card">
        <div class="challenge-card-title">${type === "daily" ? t("challenges.daily") : t("challenges.weekly")}</div>
        <div class="challenge-card-desc" data-i18n="challenges.findPair">${t("challenges.findPair")}</div>
        <div class="challenge-teams-row">
          <div class="challenge-team-badge">
            <img src="${LOGO_BASE_URL}/${teamA.id}/global/L/logo.svg" alt="${teamA.name}">
            <span>${teamA.name}</span>
          </div>
          <div class="challenge-vs">VS</div>
          <div class="challenge-team-badge">
            <img src="${LOGO_BASE_URL}/${teamB.id}/global/L/logo.svg" alt="${teamB.name}">
            <span>${teamB.name}</span>
          </div>
        </div>
        <div class="challenge-countdown">${t("challenges.nextIn")} ${hours}h ${mins}m</div>
        <div class="challenge-score-display">${totalPlayers} ${t("challenges.findPair").toLowerCase()}</div>
        ${submitBtnHtml}
      </div>
      <div class="challenge-leaderboard-title">${t("challenges.leaderboard")}</div>
      <p class="challenge-loading">${t("common.loading") || "Loading..."}</p>
    `;

    // Challenge play butonunu bagla
    const playBtn = document.getElementById("challenge-play-btn");
    if (playBtn) {
      playBtn.addEventListener("click", () => openCrossoverChallenge(type, teamA, teamB));
    }

    // Challenge liderlik tablosunu yukle
    loadChallengeLeaderboard(type);
  }

  async function loadChallengeLeaderboard(type) {
    const container = document.getElementById("challenge-content");
    if (!container) return;

    try {
      const res = await fetch(`${SERVER_URL}/api/challenges/${type}/leaderboard`);
      if (!res.ok) throw new Error("fetch_failed");
      const data = await res.json();

      const lbSection = container.querySelector(".challenge-loading");
      if (!lbSection) return;

      if (!data || data.length === 0) {
        lbSection.outerHTML = `<p class="leaderboard-empty">${t("challenges.noData")}</p>`;
        return;
      }

      const sorted = [...data].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 20);
      let html = '<ul class="leaderboard-list">';
      sorted.forEach((entry, i) => {
        html += `<li class="leaderboard-item">
          <span class="leaderboard-rank">${i + 1}</span>
          <span class="leaderboard-player">
            <span class="leaderboard-avatar${entry.photoURL ? ' has-photo' : ''}"${entry.photoURL ? ` style="background-image:url('${entry.photoURL}')"` : ''}>${entry.photoURL ? '' : getUserInitials(entry.username)}</span>
            <span class="leaderboard-username">${entry.username}</span>
          </span>
          <span class="leaderboard-score">${entry.score}</span>
        </li>`;
      });
      html += '</ul>';
      lbSection.outerHTML = html;
    } catch (err) {
      console.error("Challenge leaderboard fetch error:", err);
    }
  }

  async function submitChallengeScore(type, score) {
    const user = auth.currentUser;
    if (!user || user.isAnonymous || score <= 0) return false;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${SERVER_URL}/api/challenges/${type}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, score })
      });
      if (res.ok) {
        localStorage.setItem(`challenge_${type}_${user.uid}`, "true");
        return true;
      }
      return false;
    } catch (err) {
      console.error("Challenge submit error:", err);
      return false;
    }
  }

  // ==========================================
  // CROSSOVER INTERSECTION CHALLENGE (Phase 2: real daily/weekly rotation + backend submission)
  // ==========================================
  let currentCorrectGuesses = [];
  let crossoverTeamA = null;
  let crossoverTeamB = null;
  let crossoverActiveType = "daily"; // which challenge (daily/weekly) is currently loaded

  // Keyed per challenge type so daily and weekly progress never overwrite each other.
  function getCrossoverStorageKey(type) {
    return `local_challenge_guesses_${type}`;
  }

  // Saves the in-progress guess list, tagged to the current team pair so a future
  // daily/weekly rotation (different pair) naturally invalidates old progress
  // instead of us having to manually clear it.
  function saveCrossoverProgress() {
    try {
      const payload = {
        teamA: crossoverTeamA?.abbr || null,
        teamB: crossoverTeamB?.abbr || null,
        guesses: currentCorrectGuesses.map((p) => p.name)
      };
      localStorage.setItem(getCrossoverStorageKey(crossoverActiveType), JSON.stringify(payload));
    } catch (err) {
      console.warn("Crossover progress could not be saved:", err);
    }
  }

  function loadCrossoverProgress(type) {
    try {
      const raw = localStorage.getItem(getCrossoverStorageKey(type));
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      console.warn("Crossover progress could not be parsed:", err);
      return null;
    }
  }

  function initCrossoverChallenge(type, teamA, teamB) {
    crossoverActiveType = type;
    crossoverTeamA = teamA;
    crossoverTeamB = teamB;
    currentCorrectGuesses = [];

    const guessesListEl = document.getElementById("crossover-guesses-list");
    if (guessesListEl) guessesListEl.innerHTML = "";

    const guessesCountEl = document.getElementById("crossover-guesses-count");
    if (guessesCountEl) guessesCountEl.textContent = "(0)";

    const feedbackEl = document.getElementById("crossover-feedback-message");
    if (feedbackEl) {
      feedbackEl.textContent = "";
      feedbackEl.className = "feedback-message";
    }

    const suggestionsEl = document.getElementById("crossover-suggestions-list");
    if (suggestionsEl) {
      suggestionsEl.classList.remove("active");
      suggestionsEl.innerHTML = "";
    }

    const inputEl = document.getElementById("crossover-player-input");
    if (inputEl) {
      inputEl.value = "";
      inputEl.disabled = false;
      inputEl.classList.remove("shake-error");
    }

    if (crossoverTeamA) {
      const logoA = document.getElementById("crossover-team-a-logo");
      const nameA = document.getElementById("crossover-team-a-name");
      if (logoA) logoA.src = `${LOGO_BASE_URL}/${crossoverTeamA.id}/global/L/logo.svg`;
      if (nameA) nameA.textContent = crossoverTeamA.name;
    }
    if (crossoverTeamB) {
      const logoB = document.getElementById("crossover-team-b-logo");
      const nameB = document.getElementById("crossover-team-b-name");
      if (logoB) logoB.src = `${LOGO_BASE_URL}/${crossoverTeamB.id}/global/L/logo.svg`;
      if (nameB) nameB.textContent = crossoverTeamB.name;
    }

    // Restore any in-progress guesses for this exact team pair — only a genuinely
    // new challenge (different team pair) should ever wipe this key.
    const saved = loadCrossoverProgress(type);
    if (
      saved &&
      saved.teamA === crossoverTeamA?.abbr &&
      saved.teamB === crossoverTeamB?.abbr &&
      Array.isArray(saved.guesses)
    ) {
      saved.guesses.forEach((name) => {
        const player = playersData.find((p) => p.name === name);
        if (player && !currentCorrectGuesses.some((p) => p.name === player.name)) {
          currentCorrectGuesses.push(player);
          renderCrossoverGuess(player);
        }
      });
    }

    // Reflect whether this challenge type was already submitted (same flag the
    // Challenges card itself reads to hide/show its own submit button)
    const user = auth.currentUser;
    const alreadySubmitted =
      !!user && !user.isAnonymous && localStorage.getItem(`challenge_${type}_${user.uid}`) === "true";

    const submitBtn = document.getElementById("crossover-submit-btn");
    const submittedBadge = document.getElementById("crossover-submitted-badge");
    if (submitBtn) submitBtn.style.display = alreadySubmitted ? "none" : "";
    if (submittedBadge) submittedBadge.style.display = alreadySubmitted ? "" : "none";
  }

  function openCrossoverChallenge(type, teamA, teamB) {
    if (!teamA || !teamB) return;
    initCrossoverChallenge(type, teamA, teamB);
    changeScreen("crossover-screen");
    const inputEl = document.getElementById("crossover-player-input");
    if (inputEl) inputEl.focus();
  }

  function renderCrossoverGuess(player) {
    const listEl = document.getElementById("crossover-guesses-list");
    if (!listEl) return;

    const li = document.createElement("li");
    li.className = "crossover-guess-item";

    const avatar = document.createElement("span");
    avatar.className = "crossover-guess-avatar";
    avatar.textContent = getUserInitials(player.name);

    const nameSpan = document.createElement("span");
    nameSpan.className = "crossover-guess-name";
    nameSpan.textContent = player.name;

    const check = document.createElement("i");
    check.setAttribute("data-lucide", "check-circle-2");
    check.className = "crossover-guess-check";

    li.appendChild(avatar);
    li.appendChild(nameSpan);
    li.appendChild(check);
    listEl.appendChild(li);

    if (window.lucide) lucide.createIcons();

    const guessesCountEl = document.getElementById("crossover-guesses-count");
    if (guessesCountEl) guessesCountEl.textContent = `(${currentCorrectGuesses.length})`;
  }

  function showCrossoverFeedback(message, type) {
    const feedbackEl = document.getElementById("crossover-feedback-message");
    if (feedbackEl) {
      feedbackEl.textContent = message;
      feedbackEl.className = `feedback-message ${type}`;
    }
  }

  function triggerCrossoverShake() {
    const inputEl = document.getElementById("crossover-player-input");
    if (!inputEl) return;
    inputEl.classList.remove("shake-error");
    void inputEl.offsetWidth; // force reflow so the animation can replay
    inputEl.classList.add("shake-error");
  }

  function submitCrossoverGuess(rawName) {
    if (!crossoverTeamA || !crossoverTeamB) return;
    const trimmed = (rawName || "").trim();
    if (trimmed === "") return;

    const inputEl = document.getElementById("crossover-player-input");
    const normalizedGuess = normalizeText(trimmed);
    const found = playersData.find((p) => normalizeText(p.name) === normalizedGuess);

    if (!found) {
      showCrossoverFeedback("Player not found!", "wrong");
      triggerCrossoverShake();
      playWrong();
      return;
    }

    const alreadyGuessed = currentCorrectGuesses.some((p) => p.name === found.name);
    if (alreadyGuessed) {
      showCrossoverFeedback("You already guessed this player!", "wrong");
      triggerCrossoverShake();
      if (inputEl) inputEl.value = "";
      return;
    }

    const isValid =
      found.teams.includes(crossoverTeamA.abbr) && found.teams.includes(crossoverTeamB.abbr);

    if (isValid) {
      currentCorrectGuesses.push(found);
      renderCrossoverGuess(found);
      saveCrossoverProgress();
      showCrossoverFeedback("Player Found! 🏀", "correct");
      playCorrect();
      if (inputEl) {
        inputEl.value = "";
        inputEl.focus();
      }
      const suggestionsEl = document.getElementById("crossover-suggestions-list");
      if (suggestionsEl) {
        suggestionsEl.classList.remove("active");
        suggestionsEl.innerHTML = "";
      }
    } else {
      showCrossoverFeedback("This player did not play for both teams!", "wrong");
      triggerCrossoverShake();
      playWrong();
    }
  }

  // Dedicated server-side suggestions for the Crossover input (isolated from the
  // shared #player-input, which stays wired to Time Attack / 1v1 logic)
  let showCrossoverSuggestionsReq = 0;
  async function showCrossoverSuggestions(inputValue) {
    const suggestionsEl = document.getElementById("crossover-suggestions-list");
    const inputEl = document.getElementById("crossover-player-input");
    if (!suggestionsEl || !inputEl) return;

    suggestionsEl.innerHTML = "";

    if (inputValue.trim().length === 0) {
      suggestionsEl.classList.remove("active");
      return;
    }

    const reqId = ++showCrossoverSuggestionsReq;
    // Server-side debounced search (race-safe: only the latest request renders)
    const matches = await searchPlayerSuggestions(inputValue);

    if (reqId !== showCrossoverSuggestionsReq) return; // a newer keystroke superseded this one

    if (matches.length === 0) {
      suggestionsEl.classList.remove("active");
      return;
    }

    matches.forEach((player) => {
      const li = document.createElement("li");
      li.textContent = player.name;
      li.addEventListener("click", () => {
        inputEl.value = player.name;
        suggestionsEl.classList.remove("active");
        suggestionsEl.innerHTML = "";
        submitCrossoverGuess(player.name);
      });
      suggestionsEl.appendChild(li);
    });

    suggestionsEl.classList.add("active");
  }

  let crossoverInputDebounceTimer = null;
  document.getElementById("crossover-player-input")?.addEventListener("input", (e) => {
    clearTimeout(crossoverInputDebounceTimer);
    crossoverInputDebounceTimer = setTimeout(() => showCrossoverSuggestions(e.target.value), 250);
  });

  document.getElementById("crossover-player-input")?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const suggestionsEl = document.getElementById("crossover-suggestions-list");
    const firstSuggestion = suggestionsEl?.querySelector("li");
    if (firstSuggestion) {
      firstSuggestion.click();
    } else {
      submitCrossoverGuess(event.target.value.trim());
    }
  });

  document.addEventListener("click", (e) => {
    const suggestionsEl = document.getElementById("crossover-suggestions-list");
    const inputEl = document.getElementById("crossover-player-input");
    if (suggestionsEl && e.target !== inputEl) {
      suggestionsEl.classList.remove("active");
    }
  });

  async function submitCrossoverScore() {
    const user = auth.currentUser;
    if (!user || user.isAnonymous) {
      showCrossoverFeedback("Sign in to submit your score!", "wrong");
      return;
    }
    if (currentCorrectGuesses.length <= 0) {
      showCrossoverFeedback("Find at least one player before submitting!", "wrong");
      return;
    }

    const submitBtn = document.getElementById("crossover-submit-btn");
    if (submitBtn) submitBtn.disabled = true;

    const success = await submitChallengeScore(crossoverActiveType, currentCorrectGuesses.length);

    if (success) {
      const submittedBadge = document.getElementById("crossover-submitted-badge");
      if (submitBtn) submitBtn.style.display = "none";
      if (submittedBadge) submittedBadge.style.display = "";
      showCrossoverFeedback("Score submitted! 🏆", "correct");
      loadChallenges(currentChallengeType); // keep the Challenges card in sync
    } else {
      if (submitBtn) submitBtn.disabled = false;
      showCrossoverFeedback("Submission failed — try again.", "wrong");
    }
  }

  document.getElementById("crossover-submit-btn")?.addEventListener("click", submitCrossoverScore);

  document.getElementById("crossover-back-btn")?.addEventListener("click", () => {
    changeScreen("challenges-screen");
    loadChallenges(currentChallengeType);
  });

  return loadChallenges;
}
