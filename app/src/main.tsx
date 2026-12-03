import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, useLocation } from 'react-router-dom';
import { errorMessage, request, type Team } from './api';
import { Home } from './Home';
import { modeLinks, Notice, PageHeading, Wordmark } from './ui';
import './style.css';

const Rush = lazy(() => import('./Rush').then(module => ({ default: module.Rush })));
const Duel = lazy(() => import('./Duel').then(module => ({ default: module.Duel })));
const Mystery = lazy(() => import('./Mystery').then(module => ({ default: module.Mystery })));
const Directory = lazy(() => import('./Directory').then(module => ({ default: module.Directory })));
const legalExtension = import.meta.env.DEV ? '.html' : '';

function LoadingScreen({ title, message }: { title: string; message: string }) {
  return <section><PageHeading title={title} /><div className="panel state-panel"><Notice>{message}</Notice></div></section>;
}

function App() {
  const location = useLocation();
  const path = location.pathname.replace(/^\/+|\/+$/g, '').replace(/\.html$/i, '').toLowerCase();
  const [teams, setTeams] = useState<Team[]>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(location.pathname);

  const needsCatalog = Boolean(path && !teams);
  useEffect(() => {
    if (!needsCatalog) return;
    const abort = new AbortController();
    request<Team[]>('teams', undefined, abort.signal).then(setTeams, failure => {
      if (!abort.signal.aborted) setError(errorMessage(failure));
    });
    return () => abort.abort();
  }, [needsCatalog, attempt]);

  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const team = teams?.find(item => item.slug === path);
  const directory = path === 'teams' || path === 'team-hub';
  const baseTitle = path === 'time-rush' ? 'Time Rush' : path === '1v1' ? '1v1' : directory ? 'Who Am I?' : 'Team game';
  const title = team?.name ?? baseTitle;

  useEffect(() => {
    document.title = path ? (teams && !team && !directory && !['time-rush', '1v1'].includes(path) ? 'Page not found' : title) + ' · HoopKnowledge' : 'HoopKnowledge · NBA Trivia';
  }, [path, title, teams, directory, team]);

  return <>
    <a className="skip-link button" href="#main">Skip to content</a>
    <header className="site-header"><div className="wrap">
      <Wordmark />
      <nav className="site-nav" aria-label="Game modes">
        {modeLinks.map(mode => {
          const current = mode.path === '/' + path || (mode.path === '/teams' && (directory || Boolean(team)));
          return <Link key={mode.path} to={mode.path} aria-current={current ? 'page' : undefined}>{mode.title}</Link>;
        })}
      </nav>
    </div></header>
    <main id="main" className="wrap app-main" ref={main} tabIndex={-1}>
      {!path && <Home />}
      {path && !teams && (error ? <section>
        <PageHeading title={baseTitle} />
        <div className="panel state-panel">
          <h2>Couldn’t load the team list</h2>
          <Notice tone="error">{error}</Notice>
          <button className="button" onClick={() => { setError(''); setAttempt(current => current + 1); }}>Retry</button>
        </div>
      </section> : <LoadingScreen title={baseTitle} message="Loading NBA teams…" />)}
      {teams && path && <Suspense fallback={<LoadingScreen title={title} message="Loading game…" />}>
        {path === 'time-rush' && <Rush teams={teams} />}
        {path === '1v1' && <Duel teams={teams} />}
        {directory && <Directory teams={teams} />}
        {team && <Mystery key={team.id} team={team} teams={teams} />}
        {!team && !directory && !['time-rush', '1v1'].includes(path) && <section>
          <PageHeading title="Page not found"><p>Head back to the game menu to pick a mode.</p></PageHeading>
          <Link className="button" to="/">Back to games</Link>
        </section>}
      </Suspense>}
    </main>
    <footer className="site-footer"><div className="wrap">
      <span>HoopKnowledge</span>
      <div className="footer-links"><a href={'/impressum' + legalExtension}>Legal notice</a><a href={'/datenschutz' + legalExtension}>Privacy</a></div>
    </div></footer>
  </>;
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><App /></BrowserRouter>);
