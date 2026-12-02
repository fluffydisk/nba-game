import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, useLocation } from 'react-router-dom';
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
    <ul className="team-list">{visible.map(team => <li key={team.id}><Link to={'/' + team.slug}>{team.name}</Link></li>)}</ul>
    {!visible.length && <p role="status">No teams found.</p>}
  </section>;
}

function App() {
  const path = useLocation().pathname.replace(/^\/+|\/+$/g, '').replace(/\.html$/i, '').toLowerCase();
  const [teams, setTeams] = useState<Team[]>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const needsCatalog = Boolean(path);
  useEffect(() => {
    if (!needsCatalog) return;
    const abort = new AbortController();
    setError('');
    request<Team[]>('teams', undefined, abort.signal).then(setTeams, error => {
      if (!abort.signal.aborted) setError(errorMessage(error));
    });
    return () => abort.abort();
  }, [needsCatalog, attempt]);

  const team = teams?.find(item => item.slug === path);
  useEffect(() => {
    const title = team?.name ?? ({ 'time-rush': 'Time Rush', '1v1': '1v1', teams: 'Team mode' }[path]);
    document.title = title ? title + ' · HoopKnowledge' : 'HoopKnowledge · NBA Trivia';
  }, [path, team]);

  return <>
    <header>
      <Link className="brand" to="/">HoopKnowledge</Link>
      <nav aria-label="Game modes"><Link to="/time-rush">Time Rush</Link><Link to="/1v1">1v1</Link><Link to="/teams">Teams</Link></nav>
    </header>
    <main>
      {!path && <>
        <h1>NBA trivia</h1>
        <div className="modes">
          <Link to="/time-rush"><strong>Time Rush</strong><span>Find as many player connections as you can before time runs out.</span></Link>
          <Link to="/1v1"><strong>1v1</strong><span>Race an opponent to identify the player who links two teams.</span></Link>
          <Link to="/teams"><strong>Team mode</strong><span>Choose an NBA team and identify its mystery player.</span></Link>
        </div>
      </>}
      {path && !teams && (error ? <div role="alert"><p>{error}</p><button onClick={() => setAttempt(attempt + 1)}>Retry</button></div> : <p role="status">Loading teams…</p>)}
      {teams && path === 'time-rush' && <Rush teams={teams} />}
      {teams && path === '1v1' && <Duel teams={teams} />}
      {teams && (path === 'teams' || path === 'team-hub') && <Directory teams={teams} />}
      {teams && team && <Mystery key={team.id} team={team} teams={teams} />}
      {teams && path && !team && !['teams', 'team-hub', 'time-rush', '1v1'].includes(path) && <section><h1>Page not found</h1><Link to="/">Back to games</Link></section>}
    </main>
    <footer><a href="/impressum">Legal notice</a><a href="/datenschutz">Privacy</a></footer>
  </>;
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><App /></BrowserRouter>);
