import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Team } from './api';
import { Icon, Notice, PageHeading, TeamMark } from './ui';

export function Directory({ teams }: { teams: Team[] }) {
  const [query, setQuery] = useState('');
  const visible = teams.filter(team => (team.name + ' ' + team.abbr).toLowerCase().includes(query.trim().toLowerCase()));

  return <section>
    <PageHeading title="Who Am I?"><p>Pick an NBA team and follow the career clues to identify the mystery player.</p></PageHeading>
    <div className="directory panel">
      <div className="directory-header">
        <div className="filter-field">
          <label htmlFor="team-filter">Find a team</label>
          <div className="search-input"><Icon name="search" /><input id="team-filter" type="search" value={query} placeholder="Team name or abbreviation" onChange={event => setQuery(event.target.value)} /></div>
        </div>
        <p role="status">{visible.length === teams.length ? teams.length + ' teams' : visible.length + ' of ' + teams.length + ' teams'}</p>
      </div>
      {visible.length > 0 ? <ul className="team-list">
        {visible.map(team => <li key={team.id}><Link to={'/' + team.slug}><TeamMark abbr={team.abbr} /><strong>{team.name}</strong><Icon name="arrow" /></Link></li>)}
      </ul> : <Notice>No teams match your search. Try a team name or abbreviation.</Notice>}
    </div>
  </section>;
}
