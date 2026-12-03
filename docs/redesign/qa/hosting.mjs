import { readFileSync } from 'node:fs';
import { call, connect, localOrigin } from './playwright-mcp.mjs';

const origin = localOrigin('http://localhost:5000');
const screenshotDir = process.env.HOOPKNOWLEDGE_SCREENSHOT_DIR ?? 'docs/redesign/review/local-qa';
const teams = JSON.parse(readFileSync('server/data/catalog-teams.json', 'utf8'));
const client = await connect();
const go = path => call(client, 'browser_navigate', { url: origin + path });
const run = code => call(client, 'browser_run_code_unsafe', { code });

const screens = [
  ['home', '/', 'NBA trivia. Know the connection.', '.mode-list'],
  ['time-rush', '/time-rush', 'Time Rush', '.game-start'],
  ['1v1', '/1v1', '1v1', '.private-room'],
  ['teams', '/teams', 'Who Am I?', '.team-list'],
  ['mystery', '/losangeleslakers', 'Los Angeles Lakers', '.game-start'],
  ['legal-notice', '/impressum', 'Impressum', '.legal-main'],
  ['privacy', '/datenschutz', 'Datenschutzerklärung', '.legal-main'],
  ['missing', '/missing-qa-route', 'Page not found', '.page-heading']
];

try {
  for (const [width, height] of [[360, 800], [390, 844], [768, 960], [1024, 900], [1440, 1000], [1920, 1080]]) {
    await call(client, 'browser_resize', { width, height });
    for (const [name, path, title, ready] of screens) {
      await go(path);
      await run(`async page => {
        await page.locator(${JSON.stringify(ready)}).waitFor();
        await page.getByRole('heading', { name: ${JSON.stringify(title)}, exact: true, level: 1 }).waitFor();
        const layout = await page.evaluate(async () => {
          await document.fonts.ready;
          return { width: innerWidth, scroll: document.documentElement.scrollWidth };
        });
        if (layout.scroll > layout.width) throw Error('Horizontal overflow: ' + JSON.stringify(layout));
      }`);
      if ([390, 1440].includes(width)) {
        await call(client, 'browser_take_screenshot', { filename: screenshotDir + '/' + name + '-' + width + '.webp', fullPage: true });
      }
    }
    console.log(width + 'px: all 8 entry routes passed');
  }

  await go('/teams');
  await run(`async page => {
    for (const alias of ['/teams.html', '/team-hub', '/team-hub.html']) {
      const response = await page.request.get(${JSON.stringify(origin)}+alias,{maxRedirects:0});
      if (response.status() !== 301 || response.headers().location !== '/teams') throw Error('Redirect missing: '+alias);
    }
    for (const team of ${JSON.stringify(teams)}) {
      await page.goto(${JSON.stringify(origin)}+'/'+team.slug);
      await page.getByRole('heading',{name:team.name,exact:true,level:1}).waitFor();
      await page.getByRole('button',{name:'Easy',exact:true}).waitFor();
      await page.getByRole('button',{name:'All players',exact:true}).waitFor();
    }
  }`);
  console.log('All 30 team entry points and 3 legacy directory redirects passed');

  await run(`async page => {
    let finish;
    const blocked = new Promise(resolve => { finish = resolve; });
    let started;
    const intercepted = new Promise(resolve => { started = resolve; });
    await page.route('**/v2/teams', async request => {
      started();
      await blocked;
      await request.abort('failed');
    }, {times:1});
    await page.goto(${JSON.stringify(origin)}+'/teams');
    await page.getByText('Loading NBA teams…',{exact:true}).waitFor();
    await intercepted;
    finish();
    await page.getByRole('heading',{name:'Couldn’t load the team list'}).waitFor();
    await page.getByRole('button',{name:'Retry'}).click();
    await page.getByRole('searchbox',{name:'Find a team'}).fill('LAL');
    await page.getByRole('link',{name:'Los Angeles Lakers',exact:true}).waitFor();
    await page.getByRole('searchbox',{name:'Find a team'}).fill('not a team');
    await page.getByText('No teams match your search.',{exact:false}).waitFor();
  }`);
  console.log('Loading, failed network, retry, team filtering and empty state passed');
  await call(client, 'browser_emulate_media', { reducedMotion: 'reduce' });
  await go('/');
  await run(`async page => {
    await page.keyboard.press('Tab');
    await page.getByRole('link',{name:'Skip to content'}).press('Enter');
    if (await page.evaluate(() => document.activeElement?.id) !== 'main') throw Error('Skip link lost focus');
    await page.getByRole('link',{name:'Time Rush',exact:true}).click();
    await page.getByRole('button',{name:'Start Time Rush'}).waitFor();
    if (await page.evaluate(() => document.activeElement?.id) !== 'main') throw Error('Route focus was lost');
  }`);
  console.log('Skip link and route focus passed with reduced motion enabled');
} finally {
  await client.close();
}
