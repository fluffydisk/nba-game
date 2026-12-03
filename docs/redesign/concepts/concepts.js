const modes = [
  { id: 'rush', title: 'Time Rush', type: 'Solo · 60 seconds', detail: 'Find the player who connects two teams. Get it right to earn points and time.' },
  { id: 'duel', title: '1v1', type: 'Head-to-head', detail: 'Beat an opponent to the answer in a quick match or private room.' },
  { id: 'teams', title: 'Team Mode', type: 'Solo · 30 teams', detail: 'Follow a player’s NBA career path to work out who they are.' }
];
const directions = {
  arena: { name: 'Arena Ticket', title: 'The lineup' },
  editorial: { name: 'Courtside Press', title: 'Play the game.' },
  board: { name: 'Coach’s Board', title: 'Choose your matchup.' }
};
const params = new URLSearchParams(location.search);
const concept = Object.hasOwn(directions, params.get('concept')) ? params.get('concept') : 'arena';
const screen = params.get('screen') || 'home';
const direction = directions[concept];
const href = (target = 'home') => `?concept=${concept}&screen=${target}`;
const modeLink = mode => `<a class="mode-link" href="${href(mode.id)}"><span class="mode-type">${mode.type}</span><strong>${mode.title}</strong><span class="description">${mode.detail}</span><span class="arrow" aria-hidden="true"></span></a>`;
const nav = modes.map(mode => `<a href="${href(mode.id)}"${screen === mode.id ? ' aria-current="page"' : ''}>${mode.title}</a>`).join('');
const court = '<div class="court" aria-hidden="true"><div class="mid"></div><div class="circle"></div><div class="paint"></div><div class="arc"></div></div>';

function home() {
  if (concept === 'arena') return `
    <div class="arena-title"><h1>${direction.title}</h1><p>Three ways to play NBA trivia.</p></div>
    <div class="ticket-sheet">
      <section class="ticket-main" aria-labelledby="main-mode">
        <h2 id="main-mode">Time <br>Rush</h2>
        <p>${modes[0].detail}</p>
        <a class="button" href="${href('rush')}">Play Time Rush <span class="arrow" aria-hidden="true"></span></a>
      </section>
      <aside class="ticket-stub" aria-label="Time Rush rules">
        <div class="clock">:60</div><span class="stub-label">Seconds on the clock</span>
        ${court}
        <div class="stub-rules"><span>Solo</span><span>Starts with 2 skips</span></div>
      </aside>
    </div>
    <div class="arena-others">${modes.slice(1).map(modeLink).join('')}</div>`;
  if (concept === 'editorial') return `
    <div class="editorial-cover">
      <div class="cover-text">
        <h1>${direction.title}</h1>
        <p>Race the clock, take on an opponent, or name the player behind an NBA career.</p>
        <a class="button" href="${href('rush')}">Play Time Rush <span class="arrow" aria-hidden="true"></span></a>
      </div>
      <figure><img src="assets/courtside.webp" alt="Basketball player jumping to shoot on an outdoor court at sunset" width="1000" height="660"></figure>
    </div>
    <section class="editorial-index"><h2>Game <br>index</h2><div>${modes.map(modeLink).join('')}</div></section>`;
  return `
    <div class="board-title"><h1>${direction.title}</h1><p>Connect teams, race the clock, or trace an NBA career.</p></div>
    <div class="board-content">
      <section class="diagram" aria-labelledby="play-title">
        <h2 id="play-title">Time Rush</h2>
        <div class="tactics">${court}<div class="tactic-team one">Los Angeles<br>Lakers</div><div class="tactic-team two">Miami<br>Heat</div><div class="tactic-player">Who played for both?</div></div>
        <div class="diagram-action"><span>Solo · 60 seconds</span><a class="button" href="${href('rush')}">Play Time Rush <span class="arrow" aria-hidden="true"></span></a></div>
      </section>
      <aside class="board-modes" aria-label="More game modes">${modes.slice(1).map(modeLink).join('')}</aside>
    </div>`;
}

function rush() {
  return `
    <div class="game-heading"><h1>Time Rush</h1><p>Name a player who played for both teams.</p></div>
    <div class="game-layout">
      <section class="game" aria-label="Time Rush sample round">
        <dl class="stats"><div><dt>Time left</dt><dd id="clock">1:00</dd></div><div><dt>Score</dt><dd id="score">0</dd></div><div><dt>Streak</dt><dd id="streak">0/3</dd></div></dl>
        <div class="matchup"><strong id="first">Los Angeles Lakers</strong><span aria-hidden="true"></span><strong id="second">Miami Heat</strong></div>
        <form id="answer-form"><label for="answer">Search for a player</label><div class="answer-row"><input id="answer" placeholder="Player name" autocomplete="off" required><button class="button">Submit answer</button></div></form>
        <div class="round-actions"><button type="button" id="skip-round" class="secondary">Skip (2)</button><p id="feedback" role="status"></p></div>
      </section>
      <aside class="rules"><h2>How to play</h2><dl><div><dt>Correct guess</dt><dd>Earn points and time.</dd></div><div><dt>Wrong guess</dt><dd>Lose 5 seconds.</dd></div><div><dt>Three in a row</dt><dd>Earn an extra skip.</dd></div></dl><p class="prototype-note">Sample round for design review.</p></aside>
    </div>`;
}

function otherMode() {
  if (screen === 'duel') return `<div class="game-heading"><h1>1v1</h1><p>Race to name the player who connects two teams.</p></div>
    <div class="game-layout"><section class="game"><h2>Quick match</h2><p>Play a best-of-seven series against an opponent.</p><button class="button" data-feedback="Quick matchmaking uses the live API in the production game.">Find an opponent</button><p role="status" id="feedback"></p></section>
    <aside class="rules"><h2>Private rooms</h2><label for="series">Series length</label><select id="series"><option>Best of 7</option><option>Best of 5</option><option>Best of 3</option><option>Best of 1</option></select><button class="secondary" data-feedback="Private rooms connect through the live API in the production game.">Create room</button><form id="join-form"><label for="room-code">Room code</label><input id="room-code" minlength="8" maxlength="8" required><button class="secondary">Join room</button></form></aside></div>`;
  return `<div class="game-heading"><h1>Team Mode</h1><p>Pick a franchise and identify its mystery player.</p></div>
    <section class="game directory"><label for="team-search">Find a team</label><input id="team-search" type="search" placeholder="Search teams"><ul id="team-list"></ul><p id="feedback" role="status"></p></section>`;
}

document.body.dataset.concept = concept;
document.title = `${direction.name} · HoopKnowledge concept`;
document.querySelector('#prototype').innerHTML = `
  <header class="masthead"><div class="mast-inner"><a class="wordmark" href="${href()}" aria-label="HoopKnowledge home"><span class="brand-ball" aria-hidden="true"></span>HoopKnowledge</a><nav aria-label="Game modes">${nav}</nav></div></header>
  <main id="main" tabindex="-1">${screen === 'home' ? home() : screen === 'rush' ? rush() : otherMode()}</main>
  <footer><span>HoopKnowledge</span><span>Design preview · ${direction.name}</span></footer>`;

const feedback = document.querySelector('#feedback');
const form = document.querySelector('#answer-form');
if (form) {
  const rounds = [
    ['Los Angeles Lakers', 'Miami Heat', ['lebron james', 'shaquille oneal', 'gary payton']],
    ['Boston Celtics', 'Brooklyn Nets', ['kevin garnett', 'paul pierce', 'kyrie irving']],
    ['Chicago Bulls', 'Washington Wizards', ['michael jordan']]
  ];
  let round = 0;
  let score = 0;
  let streak = 0;
  let skips = 2;
  let seconds = 60;
  const skip = document.querySelector('#skip-round');
  const update = () => {
    document.querySelector('#first').textContent = rounds[round][0];
    document.querySelector('#second').textContent = rounds[round][1];
    document.querySelector('#score').textContent = score;
    document.querySelector('#streak').textContent = `${streak}/3`;
    document.querySelector('#clock').textContent = seconds >= 60 ? '1:' + String(seconds - 60).padStart(2, '0') : '0:' + String(seconds).padStart(2, '0');
    skip.textContent = `Skip (${skips})`;
    skip.disabled = skips === 0;
  };
  form.addEventListener('submit', event => {
    event.preventDefault();
    const guess = form.elements.answer.value.trim().toLowerCase().replaceAll(/[^a-z ]/g, '');
    if (rounds[round][2].includes(guess)) {
      score++;
      streak++;
      if (streak === 3) { skips++; streak = 0; }
      seconds = Math.min(119, seconds + 3);
      round = (round + 1) % rounds.length;
      feedback.textContent = 'Correct. +1 point, +3 seconds.';
    } else {
      streak = 0;
      seconds = Math.max(0, seconds - 5);
      feedback.textContent = 'Incorrect. −5 seconds.';
    }
    form.reset();
    update();
  });
  skip.addEventListener('click', () => {
    skips--;
    round = (round + 1) % rounds.length;
    feedback.textContent = 'Round skipped.';
    update();
  });
}
document.querySelectorAll('[data-feedback]').forEach(button => button.addEventListener('click', () => {
  feedback.textContent = button.dataset.feedback;
}));
document.querySelector('#join-form')?.addEventListener('submit', event => {
  event.preventDefault();
  feedback.textContent = 'Room joining connects through the live API in the production game.';
});
const teamSearch = document.querySelector('#team-search');
if (teamSearch) {
  const sampleTeams = ['Boston Celtics', 'Chicago Bulls', 'Golden State Warriors', 'Los Angeles Lakers', 'Miami Heat', 'New York Knicks'];
  const showTeams = () => {
    const matches = sampleTeams.filter(name => name.toLowerCase().includes(teamSearch.value.trim().toLowerCase()));
    document.querySelector('#team-list').replaceChildren(...matches.map(name => {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.className = 'secondary';
      button.textContent = name;
      button.addEventListener('click', () => { feedback.textContent = `${name} selected. Team puzzles use the live catalog in the production game.`; });
      row.append(button);
      return row;
    }));
    feedback.textContent = matches.length ? '' : 'No teams found.';
  };
  teamSearch.addEventListener('input', showTeams);
  showTeams();
}
