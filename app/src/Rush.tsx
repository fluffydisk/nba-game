import { useEffect, useRef, useState } from 'react';
import { errorMessage, request, type Team } from './api';
import { PlayerSearch } from './PlayerSearch';

type State = { teams: string[]; turn: number; score: number; skips: number; streak: number; remainingMs: number; finished: boolean; feedback?: string };

export function TeamPair({ pair, teams }: { pair: string[]; teams: Team[] }) {
  return <p className="pair">{pair.map(abbr => teams.find(team => team.abbr === abbr)?.name ?? abbr).join(' × ')}</p>;
}

export function Rush({ teams }: { teams: Team[] }) {
  const [game, setGame] = useState<{ id: string; state: State }>();
  const [deadline, setDeadline] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const locking = useRef(false);

  useEffect(() => {
    if (!deadline) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((deadline - performance.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [deadline]);

  function apply(id: string, state: State) {
    setGame({ id, state });
    setRemaining(Math.ceil(state.remainingMs / 1000));
    setDeadline(performance.now() + state.remainingMs);
  }

  async function send(action?: 'guess' | 'skip', playerId?: string) {
    if (locking.current) return;
    locking.current = true;
    setPending(true);
    setError('');
    try {
      if (!action) {
        const started = await request<{ id: string; state: State }>('rush', {});
        apply(started.id, started.state);
      } else if (game) {
        const state = await request<State>('rush/' + game.id, { action, playerId, turn: game.state.turn });
        apply(game.id, state);
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      locking.current = false;
      setPending(false);
    }
  }

  const finished = game && (game.state.finished || remaining === 0);
  return <section>
    <h1>Time Rush</h1>
    {!game ? <>
      <p>Name a player who played for both teams. Correct answers buy time. Wrong answers cost five seconds.</p>
      <button disabled={pending} onClick={() => void send()}>{pending ? 'Starting…' : 'Start Time Rush'}</button>
    </> : <>
      <div className="metrics"><span>{remaining}s left</span><span>{game.state.score} points</span><span>{game.state.streak}/3 streak</span></div>
      {finished ? <>
        <h2>Time’s up · {game.state.score} points</h2>
        <button disabled={pending} onClick={() => void send()}>Play again</button>
      </> : <>
        <TeamPair pair={game.state.teams} teams={teams} />
        <PlayerSearch key={game.state.turn} disabled={pending} onPick={player => void send('guess', player.id)} />
        <button disabled={pending || !game.state.skips} onClick={() => void send('skip')}>Skip ({game.state.skips})</button>
      </>}
      <p role="status">{game.state.feedback}</p>
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
