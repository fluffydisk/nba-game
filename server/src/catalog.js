import { readFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';

const load = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url)));
export const teams = load('catalog-teams');
const knownTeams = new Set(teams.map(team => team.abbr));
const normalize = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const roster = new Map(teams.map(team => [team.abbr, []]));
const intersections = new Map();
const players = new Map();

for (const row of load('master-players')) {
  const id = String(row.id);
  if (!row.id || !row.name || players.has(id)) continue;
  const stints = (row.career_stints ?? []).filter(stint => stint.team && stint.years);
  const affiliations = [...new Set([...(row.teams ?? []), ...stints.map(stint => stint.team)])].filter(team => knownTeams.has(team)).sort();
  const player = {
    id, name: row.display_name || row.name, difficulty: row.difficulty,
    keys: [row.name, row.display_name, ...(row.aliases ?? [])].map(normalize),
    affiliations, stints, profile: row.profile ?? {}, awards: row.awards ?? {}, photo: row.media?.headshot_url
  };
  players.set(id, player);
  for (const [index, first] of affiliations.entries()) {
    if (stints.length) roster.get(first).push(player);
    for (const second of affiliations.slice(index + 1)) {
      const key = first + ':' + second;
      if (!intersections.has(key)) intersections.set(key, { key, teams: [first, second], answers: new Set() });
      intersections.get(key).answers.add(id);
    }
  }
}

export const playerById = id => typeof id === 'string' ? players.get(id) : undefined;
export const playerSummary = player => ({ id: player.id, name: player.name });

export function search(input) {
  const query = normalize(input);
  if (query.length < 2 || query.length > 80) return [];
  const matches = [];
  for (const player of players.values()) {
    if (player.keys.some(key => key.includes(query))) matches.push(player);
  }
  return matches.sort((a, b) => Number(b.keys.includes(query)) - Number(a.keys.includes(query)))
    .slice(0, 10).map(playerSummary);
}

export function draw(pool, previous) {
  if (!pool.length) return undefined;
  const available = pool.length > 1 ? pool.filter(item => item !== previous) : pool;
  return available[randomInt(available.length)];
}

const pairs = [...intersections.values()];
export const pickPair = previous => draw(pairs, previous);
export function teamRoster(abbr, easy) {
  return (roster.get(abbr) ?? []).filter(player => !easy || player.difficulty === 'easy');
}
