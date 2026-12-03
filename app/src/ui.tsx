import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Team } from './api';

export const modeLinks = [
  { path: '/time-rush', title: 'Time Rush', format: 'Solo · 60 seconds', detail: 'Find the shared player before the clock runs out.', icon: 'timer' },
  { path: '/1v1', title: '1v1', format: 'Head-to-head', detail: 'Race an opponent to connect two teams.', icon: 'duel' },
  { path: '/teams', title: 'Who Am I?', format: 'Solo · 30 teams', detail: 'Pick a team and identify the player from their career path.', icon: 'route' }
] as const;

export function Icon({ name }: { name: 'arrow' | 'back' | 'timer' | 'duel' | 'route' | 'search' }) {
  return <i className={'icon icon-' + name} aria-hidden="true"><i /></i>;
}

export function Wordmark() {
  return <Link className="wordmark" to="/" aria-label="HoopKnowledge home"><span className="ball-mark" aria-hidden="true" />HoopKnowledge</Link>;
}

export function PageHeading({ title, children, back }: { title: string; children?: ReactNode; back?: { to: string; label: string } }) {
  return <div className="page-heading">
    {back && <Link className="back-link" to={back.to}><Icon name="back" />{back.label}</Link>}
    <h1>{title}</h1>
    {children && <div className="page-description">{children}</div>}
  </div>;
}

export function Notice({ children, tone = 'info' }: { children?: ReactNode; tone?: 'info' | 'error' | 'success' }) {
  return <div className={'notice notice-' + tone} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function Scoreboard({ items }: { items: { label: string; value: ReactNode; urgent?: boolean }[] }) {
  return <dl className="scoreboard">{items.map(({ label, value, urgent }) =>
    <div key={label} className={urgent ? 'score-urgent' : undefined}><dt>{label}</dt><dd>{value}</dd></div>
  )}</dl>;
}

export function CourtLines() {
  return <div className="court-lines" aria-hidden="true">
    <i className="court-mid" /><i className="court-circle" />
    <i className="court-paint court-left" /><i className="court-paint court-right" />
    <i className="court-arc court-left" /><i className="court-arc court-right" />
  </div>;
}

export function TeamMark({ abbr }: { abbr: string }) {
  return <span className="team-mark" aria-hidden="true">{abbr}</span>;
}

export function TeamPair({ pair, teams }: { pair: string[]; teams: Team[] }) {
  return <div className="matchup">
    {pair.map(abbr => <div className="matchup-team" key={abbr}>
      <TeamMark abbr={abbr} /><strong>{teams.find(team => team.abbr === abbr)?.name ?? abbr}</strong>
    </div>)}
  </div>;
}

export function Rules({ title = 'How to play', items }: { title?: string; items: [string, string][] }) {
  return <aside className="rules panel">
    <h2>{title}</h2>
    <dl>{items.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
  </aside>;
}
