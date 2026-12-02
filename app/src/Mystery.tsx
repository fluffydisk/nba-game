import { Link } from 'react-router-dom';
import { useRef, useState } from 'react';
import { api, errorMessage, request, type Player, type Team } from './api';
import { PlayerSearch } from './PlayerSearch';

type Comparison = { label: string; value: string | number; match: 'match' | 'higher' | 'lower' | 'different' | 'unknown' };
type State = {
  round: number;
  wrong: number;
  career: { team: string; years?: string }[];
  guesses: (Player & { comparison: Comparison[] })[];
  awards?: { allStar?: number; mvp?: number; titles?: number };
  photoUnlocked: boolean;
  result: 'solved' | 'revealed' | null;
  answer?: Player;
};
const markers = { match: 'Match', higher: 'Target is higher', lower: 'Target is lower', different: 'Different', unknown: 'Unavailable' };

export function Mystery({ team, teams }: { team: Team; teams: Team[] }) {
  const [game, setGame] = useState<{ id: string; state: State }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const locking = useRef(false);

  async function send(action: 'easy' | 'all' | 'guess' | 'reveal' | 'next', playerId?: string) {
    if (locking.current) return;
    locking.current = true;
    setPending(true);
    setError('');
    try {
      if (action === 'easy' || action === 'all') {
        setGame(await request<{ id: string; state: State }>('mystery', { team: team.abbr, difficulty: action }));
      } else if (game) {
        const state = await request<State>('mystery/' + game.id, { action, playerId, round: game.state.round });
        setGame({ id: game.id, state });
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      locking.current = false;
      setPending(false);
    }
  }

  const state = game?.state;
  return <section>
    <Link to="/teams">← All teams</Link>
    <h1>{team.name}</h1>
    <h2>Who Am I?</h2>
    {!state || !game ? <>
      <p>Use the career path and compare your guesses to identify the mystery player.</p>
      <div className="actions">
        <button disabled={pending} onClick={() => void send('easy')}>Easy</button>
        <button disabled={pending} onClick={() => void send('all')}>All players</button>
      </div>
    </> : <>
      <h3>Career path</h3>
      <ol className="career">{state.career.map((stint, index) => <li key={index}>
        {teams.find(item => item.abbr === stint.team)?.name ?? stint.team}{stint.years && ' · ' + stint.years}
      </li>)}</ol>
      {state.awards && <p>All-Star appearances: {state.awards.allStar ?? '—'} · MVP: {state.awards.mvp ?? '—'} · Titles: {state.awards.titles ?? '—'}</p>}
      {state.photoUnlocked && <img width="130" height="95" src={api + '/v2/mystery/' + game.id + '/photo/' + state.round} alt="Mystery player photo hint" />}
      <p>{state.wrong} incorrect guesses</p>
      {state.result ? <>
        <p role="status"><strong>{state.answer?.name}</strong> · {state.result === 'solved' ? 'Correct!' : 'Answer revealed'}</p>
        <div className="actions">
          <button disabled={pending} onClick={() => void send('next')}>Next player</button>
          <button disabled={pending} onClick={() => setGame(undefined)}>Change difficulty</button>
        </div>
      </> : <>
        <PlayerSearch key={state.round} disabled={pending} onPick={player => void send('guess', player.id)} />
        {state.wrong >= 6 && <button disabled={pending} onClick={() => void send('reveal')}>Reveal answer</button>}
      </>}
      {[...state.guesses].reverse().map(guess => <article className="guess" key={guess.id}>
        <h3>{guess.name}</h3>
        <dl>{guess.comparison.map(cell => <div data-match={cell.match} key={cell.label}>
          <dt>{cell.label}</dt><dd>{cell.value} <small>{markers[cell.match]}</small></dd>
        </div>)}</dl>
      </article>)}
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
