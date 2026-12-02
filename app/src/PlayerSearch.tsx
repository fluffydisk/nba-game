import { useEffect, useState } from 'react';
import { errorMessage, request, type Player } from './api';

export function PlayerSearch({ disabled, onPick }: { disabled?: boolean; onPick: (player: Player) => void }) {
  const [query, setQuery] = useState('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (disabled || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const results = await request<Player[]>('players?q=' + encodeURIComponent(query), undefined, controller.signal);
        if (!controller.signal.aborted) {
          setPlayers(results);
          setStatus(results.length ? '' : 'No players found.');
        }
      } catch (error) {
        if (!controller.signal.aborted) setStatus(errorMessage(error));
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, disabled]);

  function pick(player: Player) {
    setQuery('');
    setPlayers([]);
    setStatus('');
    onPick(player);
  }

  return <form className="search" onSubmit={event => {
    event.preventDefault();
    if (!disabled && players[0]) pick(players[0]);
  }}>
    <label htmlFor="player-query">Search for a player</label>
    <input id="player-query" type="search" value={query} disabled={disabled} maxLength={80}
      placeholder="Player name" autoComplete="off" onChange={event => {
        setQuery(event.target.value);
        setPlayers([]);
        setStatus('');
      }} />
    {!disabled && players.length > 0 && <ul aria-label="Player results">
      {players.map(player => <li key={player.id}><button type="button" onClick={() => pick(player)}>{player.name}</button></li>)}
    </ul>}
    {status && <p role="status">{status}</p>}
  </form>;
}
