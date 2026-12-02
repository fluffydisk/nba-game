const STREAK_TARGET = 3;
const WRONG_ANSWER_PENALTY = 5;
const REWARDS = new Map([
  ["easy", { points: 1, timeBonus: 3, labelKey: "game.correctEasy", icon: "🟢" }],
  ["medium", { points: 2, timeBonus: 5, labelKey: "game.correctMedium", icon: "🟡" }],
  ["hard", { points: 3, timeBonus: 8, labelKey: "game.correctHard", icon: "🔥" }]
]);

export function createTimeAttack({ onUpdate, onRound, onAnswer, onFinish, onTick }) {
  let roundId = 0;
  let timer;
  let nextRound;
  let deadline = 0;
  let ready = false;
  let pair = [];
  let teams = [];
  const state = { score: 0, seconds: 60, skips: 2, streak: 0, guesses: [] };

  function stop() {
    clearInterval(timer);
    clearTimeout(nextRound);
    timer = undefined;
    ready = false;
    roundId++;
  }

  function publish() {
    state.seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
    onUpdate(state, state.streak / STREAK_TARGET);
    if (state.seconds === 0 && timer !== undefined) {
      stop();
      onFinish(state.score);
    }
  }

  function openRound() {
    clearTimeout(nextRound);
    if (timer === undefined) return;
    publish();
    if (timer === undefined) return;

    const first = Math.floor(Math.random() * teams.length);
    const offset = 1 + Math.floor(Math.random() * (teams.length - 1));
    pair = [teams[first], teams[(first + offset) % teams.length]];
    ready = false;
    const id = ++roundId;
    onRound(pair, () => {
      if (id !== roundId || timer === undefined) return false;
      publish();
      ready = timer !== undefined;
      return ready;
    });
  }

  function start(availableTeams) {
    stop();
    teams = availableTeams;
    Object.assign(state, { score: 0, seconds: 60, skips: 2, streak: 0, guesses: [] });
    deadline = performance.now() + 60_000;
    timer = setInterval(() => {
      const previous = state.seconds;
      publish();
      if (state.seconds > 0 && state.seconds !== previous) onTick(state.seconds);
    }, 100);
    openRound();
  }

  function skip() {
    if (timer === undefined || state.skips <= 0) return;
    state.skips--;
    openRound();
  }

  function answer(player) {
    if (!ready || timer === undefined) return;
    publish();
    if (timer === undefined) return;
    ready = false;

    const correct = pair.every((team) => player?.teams?.includes(team.abbr));
    if (correct) {
      const difficulty = REWARDS.has(player.difficulty) ? player.difficulty : "medium";
      const reward = REWARDS.get(difficulty);
      state.score += reward.points;
      state.guesses = [...state.guesses.slice(-2), player.name];
      deadline += reward.timeBonus * 1000;
      state.streak++;
      if (state.streak === STREAK_TARGET) {
        state.skips++;
        state.streak = 0;
      }
      onAnswer({ difficulty, reward });
    } else {
      deadline -= WRONG_ANSWER_PENALTY * 1000;
      state.streak = 0;
      onAnswer({ penalty: WRONG_ANSWER_PENALTY });
    }

    publish();
    if (timer !== undefined) nextRound = setTimeout(openRound, 650);
  }

  return { state, start, stop, skip, answer };
}
