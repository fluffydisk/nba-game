import { draw, playerById, playerSummary, teamRoster } from './catalog.js';

export function startMystery(team, difficulty) {
  const pool = teamRoster(team, difficulty === 'easy');
  const target = draw(pool);
  return target && { pool, target, wrong: 0, guesses: [], result: null, round: 1 };
}

const comparisonFields = [
  ['Position', p => p.profile.position], ['Height', p => p.profile.height],
  ['Country', p => p.profile.country], ['College', p => p.profile.college],
  ['Draft', p => p.profile.draft], ['PPG', p => p.profile.stats?.ppg],
  ['RPG', p => p.profile.stats?.rpg], ['APG', p => p.profile.stats?.apg],
  ['All-Star appearances', p => p.awards.all_star_count]
];

export function mysteryView(game) {
  const { target, wrong, guesses, result, round } = game;
  return {
    round, wrong, guesses, result,
    career: target.stints.map(stint => ({ team: stint.team, years: wrong >= 1 || result ? stint.years : undefined })),
    awards: wrong >= 3 || result ? { allStar: target.awards.all_star_count, mvp: target.awards.mvp_count, titles: target.awards.championships } : undefined,
    photoUnlocked: (wrong >= 5 || Boolean(result)) && Boolean(target.photo),
    answer: result ? playerSummary(target) : undefined
  };
}

export function playMystery(game, action) {
  if (action.round !== game.round) return mysteryView(game);
  if (action.action === 'next' && game.result) {
    game.target = draw(game.pool, game.target);
    Object.assign(game, { wrong: 0, guesses: [], result: null, round: game.round + 1 });
  }
  if (game.result) return mysteryView(game);
  if (action.action === 'reveal' && game.wrong >= 6) game.result = 'revealed';
  if (action.action === 'guess') {
    const player = playerById(action.playerId);
    if (!player || game.guesses.some(guess => guess.id === player.id)) return mysteryView(game);
    if (player === game.target) game.result = 'solved';
    else game.wrong++;
    game.guesses.push({
      ...playerSummary(player),
      comparison: comparisonFields.map(([label, extract]) => {
        const value = extract(player);
        const expected = extract(game.target);
        let match = 'unknown';
        if (value != null && expected != null) {
          if (value === expected) match = 'match';
          else if (typeof value === 'number' && typeof expected === 'number') match = value < expected ? 'higher' : 'lower';
          else match = 'different';
        }
        return { label, value: value ?? '—', match };
      })
    });
  }
  return mysteryView(game);
}
