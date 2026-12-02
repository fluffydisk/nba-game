import { readFile, writeFile } from 'node:fs/promises';

const teams = JSON.parse(await readFile(new URL('../../server/data/catalog-teams.json', import.meta.url), 'utf8'));
const urls = ['', 'time-rush', '1v1', 'teams', ...teams.map(team => team.slug)];
const entries = urls.map(path => `  <url><loc>https://hoopknowledge.com/${path}</loc></url>`).join('\n');
await writeFile(new URL('../dist/sitemap.xml', import.meta.url),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`);
