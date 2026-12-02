import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickPair, playerById, search, teams } from '../src/catalog.js';
import { playRush, rushView, startRush } from '../src/rush.js';
import { mysteryView, playMystery, startMystery } from '../src/mystery.js';

test('catalog retains 30 slugs and offers playable pairs', () => {
  assert.equal(teams.length, 30);
  assert.equal(new Set(teams.map(team => team.slug)).size, 30);
  assert.ok(pickPair().answers.size > 0);
  assert.ok(search('lebron').some(player => player.name.includes('James')));
  for (const team of teams) assert.ok(startMystery(team.abbr, 'all'), team.abbr);
  for (const team of teams) assert.ok(startMystery(team.abbr, 'easy'), team.abbr);
});

test('Time Rush rewards correct guesses, earns a skip and ignores stale turns', () => {
  const now = 100;
  const game = startRush(now);
  assert.equal(rushView(game, now).remainingMs, 60_000);
  for (let turn = 1; turn <= 3; turn++) {
    const playerId = [...game.pair.answers][0];
    assert.ok(playerById(playerId));
    const state = playRush(game, { action: 'guess', playerId, turn }, now);
    assert.equal(state.turn, turn + 1);
    assert.ok(state.remainingMs > 60_000);
    assert.equal(playRush(game, { action: 'guess', playerId, turn }, now).score, state.score);
  }
  assert.equal(game.skips, 3);
  assert.equal(game.streak, 0);
  assert.equal(playRush(game, { action: 'skip', turn: game.turn }, game.deadline).skips, 3);
});

test('mystery releases hints progressively and rotates to a different target', () => {
  const game = startMystery('LAL', 'easy');
  assert.equal(mysteryView(game).answer, undefined);
  assert.equal(mysteryView(game).career[0].years, undefined);
  assert.equal(playMystery(game, { action: 'reveal', round: 1 }).result, null);
  const guesses = [...search('kevin'), ...search('michael')].filter(p => p.id !== game.target.id).slice(0, 6);
  for (const player of guesses) playMystery(game, { action: 'guess', playerId: player.id, round: 1 });
  assert.equal(game.wrong, 6);
  assert.ok(mysteryView(game).awards);
  assert.ok(mysteryView(game).career[0].years);
  assert.equal(playMystery(game, { action: 'reveal', round: 1 }).answer.id, game.target.id);
  const original = game.target.id;
  assert.equal(playMystery(game, { action: 'next', round: 1 }).round, 2);
  assert.notEqual(game.target.id, original);
});
