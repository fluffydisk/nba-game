import { pickPair, playerById } from './catalog.js';

const rewards = { easy: [1, 3], medium: [2, 5], hard: [3, 8] };

export function startRush(now) {
  return { deadline: now + 60_000, score: 0, skips: 2, streak: 0, turn: 1, pair: pickPair() };
}

export function rushView(game, now, feedback) {
  return {
    teams: game.pair.teams, turn: game.turn, score: game.score, skips: game.skips, streak: game.streak,
    remainingMs: Math.max(0, game.deadline - now), finished: game.deadline <= now, feedback
  };
}

export function playRush(game, action, now) {
  if (game.deadline <= now || action.turn !== game.turn) return rushView(game, now);
  let feedback;
  if (action.action === 'skip' && game.skips > 0) {
    game.skips--;
    feedback = 'Round skipped.';
  } else if (action.action === 'guess') {
    const player = playerById(action.playerId);
    if (!player) return rushView(game, now);
    if (game.pair.answers.has(player.id)) {
      const [points, seconds] = Object.hasOwn(rewards, player.difficulty) ? rewards[player.difficulty] : rewards.medium;
      game.score += points;
      game.deadline += seconds * 1000;
      if (++game.streak === 3) {
        game.skips++;
        game.streak = 0;
      }
      feedback = `Correct · +${points} points, +${seconds}s`;
    } else {
      game.deadline -= 5000;
      game.streak = 0;
      feedback = 'Incorrect · −5 seconds';
    }
  } else {
    return rushView(game, now);
  }
  game.pair = pickPair(game.pair);
  game.turn++;
  return rushView(game, now, feedback);
}
