import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { errorMessage, request, type Team } from './api';
import { Duel } from './Duel';
import { Mystery } from './Mystery';
import { Rush } from './Rush';
import './style.css';

function Directory({ teams }: { teams: Team[] }) {
  const [query, setQuery] = useState('');
  const visible = teams.filter(team => (team.name + ' ' + team.abbr).toLowerCase().includes(query.trim().toLowerCase()));
  return <section>
    <h1>Team mode</h1>
    <label>Find a team <input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <ul className="team-list">{visible.map(team => <li key={team.id}><a href={'/' + team.slug}>{team.name}</a></li>)}</ul>
    {!visible.length && <p role="status">No teams found.</p>}
  </section>;
}

function App() {
  const path = location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  const [teams, setTeams] = useState<Team[]>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!path) return;
    const abort = new AbortController();
    setError('');
    request<Team[]>('teams', undefined, abort.signal).then(setTeams, error => {
      if (!abort.signal.aborted) setError(errorMessage(error));
    });
    return () => abort.abort();
  }, [path, attempt]);

  const team = teams?.find(item => item.slug === path);
  useEffect(() => {
    const title = team?.name ?? ({ 'time-rush': 'Time Rush', '1v1': '1v1', teams: 'Team mode' }[path]);
    document.title = title ? title + ' · HoopKnowledge' : 'HoopKnowledge · NBA Trivia';
  }, [path, team]);

  return <>
    <header>
      <a className="brand" href="/">HoopKnowledge</a>
      <nav aria-label="Game modes"><a href="/time-rush">Time Rush</a><a href="/1v1">1v1</a><a href="/teams">Teams</a></nav>
    </header>
    <main>
      {!path && <>
        <h1>NBA trivia</h1>
        <div className="modes">
          <a href="/time-rush"><strong>Time Rush</strong><span>Find as many player connections as you can before time runs out.</span></a>
          <a href="/1v1"><strong>1v1</strong><span>Race an opponent to identify the player who links two teams.</span></a>
          <a href="/teams"><strong>Team mode</strong><span>Choose an NBA team and identify its mystery player.</span></a>
        </div>
      </>}
      {path && !teams && (error ? <div role="alert"><p>{error}</p><button onClick={() => setAttempt(attempt + 1)}>Retry</button></div> : <p role="status">Loading teams…</p>)}
      {teams && path === 'time-rush' && <Rush teams={teams} />}
      {teams && path === '1v1' && <Duel teams={teams} />}
      {teams && (path === 'teams' || path === 'team-hub') && <Directory teams={teams} />}
      {teams && team && <Mystery team={team} teams={teams} />}
      {teams && path && !team && !['teams', 'team-hub', 'time-rush', '1v1'].includes(path) && <section><h1>Page not found</h1><a href="/">Back to games</a></section>}
    </main>
    <footer><a href="/impressum">Legal notice</a><a href="/datenschutz">Privacy</a></footer>
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
