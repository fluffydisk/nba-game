import {readFileSync} from 'node:fs';
import { connect, call, localOrigin } from './playwright-mcp.mjs';

const origin = localOrigin('http://localhost:5173');
const teams=JSON.parse(readFileSync('server/data/catalog-teams.json','utf8'));
const players=JSON.parse(readFileSync('server/data/master-players.json','utf8')).map(row=>({
 name:row.display_name || row.name,
 teams:[...(row.teams ?? []),...(row.career_stints ?? []).map(stint=>stint.team)]
}));
const client = await connect();
const go=path=>call(client,'browser_navigate',{url:origin+path});
const run=code=>call(client,'browser_run_code_unsafe',{code});
const shot=(device,name)=>call(client,'browser_take_screenshot',{filename:(process.env.HOOPKNOWLEDGE_SCREENSHOT_DIR ?? 'docs/redesign/review/local-qa')+'/'+device+'-'+name+'.webp',fullPage:true});
const answer = `async (name, tab = page, keyboard = false) => {
  const field=tab.getByRole('combobox',{name:'Search for a player'});
  await field.fill(name);
  const option=tab.getByRole('option',{name,exact:true});
  await option.waitFor();
  if (keyboard) {
    await field.press('ArrowDown');
    if ((await field.getAttribute('aria-activedescendant')) !== (await option.getAttribute('id'))) throw Error('Keyboard option not selected');
    await field.press('Enter');
  } else await option.click();
}`;
const pairData=JSON.stringify(teams.map(team=>[team.name,team.abbr]));
const playerData=JSON.stringify(players);
const choose = `async(tab=page)=>{
  const names=await tab.locator('.matchup-team strong').allTextContents();
  if (names.length!==2) throw Error('Matchup did not show two teams');
  const codes=names.map(name=>new Map(${pairData}).get(name));
  const candidate=${playerData}.find(player=>codes.every(code=>player.teams.includes(code)) && player.name.length <=80);
  if (!candidate) throw Error('No matching player in local fixture: '+names);
  return candidate.name;
}`;

try {
 for (const [device,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
  await call(client,'browser_resize',{width,height});
  await go('/time-rush');
  await run(`async page=>{await page.getByRole('button',{name:'Start Time Rush'}).waitFor();}`);
  await shot(device,'rush-entry');
  await run(`async page=>{
   await page.clock.install();
   await page.getByRole('button',{name:'Start Time Rush'}).click();
   await page.getByRole('heading',{name:'Who played for both?'}).waitFor();
   await page.getByRole('timer').getByText(/0:59|1:00/).waitFor();
  }`);
  await shot(device,'rush-round');
  await run(`async page=>{
   const answer=${answer};
   const choose=${choose};
   await answer(await choose(),page,true);
   await page.getByText(/Correct · \+/).waitFor();
   const score=await page.locator('.scoreboard > div').filter({has:page.getByText('Score',{exact:true})}).locator('dd').innerText();
   if(Number(score)<1) throw Error('Correct guess did not change the score');
   await page.getByRole('button',{name:'Skip (2)',exact:true}).click();
   await page.getByRole('button',{name:'Skip (1)',exact:true}).waitFor();
   await page.clock.fastForward(70000);
   await page.getByRole('heading',{name:'Time’s up'}).waitFor();
  }`);
  await shot(device,'rush-result');
  await run(`async page=>{await page.getByRole('button',{name:'Play again'}).click();await page.getByRole('heading',{name:'Who played for both?'}).waitFor();await page.clock.resume();}`);
  console.log(device,'Rush start, keyboard search, correct answer, score feedback, skip, simulated client expiry and play again passed');

  await go('/losangeleslakers');
  await run(`async page=>{await page.getByRole('button',{name:'Easy',exact:true}).waitFor();}`);
  await shot(device,'mystery-entry');
  await run(`async page=>{
   await page.getByRole('button',{name:'Easy',exact:true}).click();
   await page.getByRole('heading',{name:'Career path'}).waitFor();
   const answer=${answer};
   for (const [i,name] of ['Michael Jordan','Tim Duncan','Dirk Nowitzki','Stephen Curry','Klay Thompson','Reggie Miller'].entries()){
    await answer(name);
    await page.getByText((i+1)+' incorrect '+(i===0?'guess':'guesses'),{exact:true}).waitFor();
   }
   await page.getByRole('heading',{name:'Your guesses'}).waitFor();
   await page.getByText('All-Star appearances',{exact:true}).first().waitFor();
  }`);
  await shot(device,'mystery-round');
  await run(`async page=>{await page.getByRole('button',{name:'Reveal answer'}).click();await page.getByRole('heading',{name:'Answer revealed'}).waitFor();}`);
  await shot(device,'mystery-result');
  await run(`async page=>{
   await page.getByRole('button',{name:'Next player'}).click();
   await page.getByText('0 incorrect guesses',{exact:true}).waitFor();
   if(await page.getByRole('heading',{name:'Your guesses'}).count()) throw Error('Previous guesses were retained');
  }`);
  console.log(device,'Mystery start, six guesses, comparison hints, reveal and next player passed');

  await go('/1v1');
  await run(`async page=>{await page.getByRole('button',{name:'Find an opponent'}).waitFor();if(!await page.getByRole('button',{name:'Join room',exact:true}).isDisabled()) throw Error('Join link enabled without a code');}`);
  await shot(device,'duel-entry');
  await run(`async page=>{
   await page.getByRole('textbox',{name:'Room code'}).fill('ZZZZZZZZ');
   await page.getByRole('button',{name:'Join room',exact:true}).click();
   await page.getByRole('alert').getByText('Room not found.').waitFor();
   await page.getByRole('combobox',{name:'Series length'}).selectOption('1');
   await page.getByRole('button',{name:'Create private room'}).click();
   await page.getByRole('heading',{name:'Private room ready'}).waitFor();
  }`);
  await shot(device,'duel-room');
  await run(`async page=>{
   const guest=await page.context().newPage();
   await guest.setViewportSize(page.viewportSize());
   const text=await page.locator('.room-key').innerText();
   await guest.goto(page.url());
   await guest.getByRole('textbox',{name:'Room code'}).fill(text.trim().slice(-8));
   await guest.getByRole('button',{name:'Join room',exact:true}).click();
   await guest.getByRole('heading',{name:'Who played for both?'}).waitFor();
   await page.getByRole('heading',{name:'Who played for both?'}).waitFor();
   await page.bringToFront();
  }`);
  await shot(device,'duel-round');
  await run(`async page=>{
   const host=page.context().pages()[0];
   const guest=page.context().pages()[1];
   const choose=${choose};
   const answer=${answer};
   await answer(await choose(host),host);
   await host.getByRole('heading',{name:'You won'}).waitFor();
   await guest.getByRole('heading',{name:'You lost'}).waitFor();
   await host.bringToFront();
  }`);
  await shot(device,'duel-result');
  await run(`async page=>{
   const [host,guest]=page.context().pages();
   await host.getByRole('button',{name:'Back to lobby'}).click();
   await guest.getByRole('button',{name:'Back to lobby'}).click();
   await host.getByRole('button',{name:'Find an opponent'}).click();
   await host.getByRole('heading',{name:'Finding an opponent'}).waitFor();
   await guest.getByRole('button',{name:'Find an opponent'}).click();
   await host.getByRole('heading',{name:'Who played for both?'}).waitFor();
   await host.getByRole('button',{name:'Vote to skip'}).click();
   await guest.getByRole('button',{name:'Agree to skip'}).click();
   await host.getByText('Round skipped.').waitFor();
   await guest.getByRole('button',{name:'Leave match'}).click();
   await host.getByRole('heading',{name:'You won'}).waitFor();
   await guest.close();
  }`);
  console.log(device,'Duel invalid code recovery, private room creation/join, scoring, results, quick queue, shared skip, forfeit passed');
 }
} finally { await client.close(); }
