import { useEffect, useId, useRef, useState } from 'react';
import { errorMessage, request, type Player } from './api';
import { Icon } from './ui';

export function PlayerSearch({ disabled, pending, onPick }: { disabled?: boolean; pending?: boolean; onPick: (player: Player) => void }) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [status, setStatus] = useState('');
  const [active, setActive] = useState(-1);
  const [show, setShow] = useState(true);
  const open = !disabled && !pending && show && players.length > 0;
  const listId = id + '-results';

  useEffect(() => { field.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    if (disabled || pending || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const results = await request<Player[]>('players?q=' + encodeURIComponent(query), undefined, controller.signal);
        if (!controller.signal.aborted) {
          setPlayers(results);
          setStatus(results.length ? results.length + ' players found.' : 'No players found. Try another name.');
        }
      } catch (error) {
        if (!controller.signal.aborted) setStatus(errorMessage(error));
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, disabled, pending]);

  useEffect(() => {
    if (open && active >= 0) document.getElementById(listId + '-' + active)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId, open]);

  function pick(player: Player) {
    setQuery('');
    setPlayers([]);
    setStatus('');
    setActive(-1);
    onPick(player);
  }

  return <form className="player-search" onSubmit={event => {
    event.preventDefault();
    if (open) pick(players[Math.max(0, active)]);
  }}>
    <label htmlFor={id}>Search for a player</label>
    <div className="search-input">
      <Icon name="search" />
      <input id={id} ref={field} type="search" role="combobox" value={query} disabled={disabled} readOnly={pending}
        aria-autocomplete="list" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? listId + '-' + active : undefined}
        maxLength={80} placeholder="Player name" autoComplete="off"
        onFocus={() => setShow(true)}
        onBlur={() => { setShow(false); setActive(-1); }}
        onKeyDown={event => {
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            setShow(false);
            setActive(-1);
          }
          if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !players.length) return;
          event.preventDefault();
          setShow(true);
          setActive(index => event.key === 'ArrowDown' ? Math.min(players.length - 1, index + 1) : Math.max(0, index - 1));
        }}
        onChange={event => {
          const value = event.target.value;
          setQuery(value);
          setPlayers([]);
          setActive(-1);
          setShow(true);
          setStatus(value.trim().length >= 2 ? 'Searching players…' : '');
        }}
      />
    </div>
    {open && <ul className="player-options" id={listId} role="listbox" aria-label="Player results">
      {players.map((player, index) => <li key={player.id} id={listId + '-' + index} role="option"
        aria-selected={index === active} onMouseDown={event => event.preventDefault()} onClick={() => pick(player)}>{player.name}</li>)}
    </ul>}
    <p className={open ? 'sr-only' : 'search-status'} role="status">{pending ? 'Checking answer…' : show && status}</p>
  </form>;
}
