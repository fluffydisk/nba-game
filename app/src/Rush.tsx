import { useEffect, useRef, useState } from 'react';
import { errorMessage, request, type Team } from './api';
import { PlayerSearch } from './PlayerSearch';
import { Notice, PageHeading, Rules, Scoreboard, TeamPair } from './ui';

type State = { teams: string[]; turn: number; score: number; skips: number; streak: number; remainingMs: number; finished: boolean; feedback?: string };

const rules: [string, string][] = [
  ['Connect the teams', 'Name a player who played for both franchises.'],
  ['Earn time', 'Correct guesses add points and seconds. A wrong guess costs five seconds.'],
  ['Manage skips', 'Start with two skips. Three correct guesses in a row earn another.']
];

export function Rush({ teams }: { teams: Team[] }) {
  const [game, setGame] = useState<{ id: string; state: State }>();
  const [deadline, setDeadline] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const locking = useRef(false);
  const result = useRef<HTMLHeadingElement>(null);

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

  const finished = Boolean(game && (game.state.finished || remaining === 0));
  useEffect(() => { if (finished) result.current?.focus(); }, [finished]);
  const clock = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');

  return <section>
    <PageHeading title="Time Rush"><p>Name a player who played for both teams. Keep the run alive with correct answers.</p></PageHeading>
    <div className="game-layout">
      <div className="play-column">
        {!game ? <section className="panel game-start">
          <div className="start-clock" aria-label="One minute">1:00</div>
          <div><h2>Beat the clock</h2><p>Start with 60 seconds and two skips. See how many connections you can find.</p></div>
          <button className="button" disabled={pending} onClick={() => void send()}>{pending ? 'Starting…' : 'Start Time Rush'}</button>
        </section> : <section className="panel play-panel" aria-label={finished ? 'Run result' : 'Current round'}>
          <Scoreboard items={[
            { label: 'Time left', value: <span role="timer">{clock}</span>, urgent: remaining <= 10 && !finished },
            { label: 'Score', value: game.state.score },
            { label: 'Streak', value: game.state.streak + '/3' }
          ]} />
          {finished ? <div className="round-result">
            <h2 tabIndex={-1} ref={result}>Time’s up</h2>
            <p>You scored <strong>{game.state.score}</strong> {game.state.score === 1 ? 'point' : 'points'}.</p>
            <button className="button" disabled={pending} onClick={() => void send()}>{pending ? 'Starting…' : 'Play again'}</button>
          </div> : <>
            <h2 className="round-prompt">Who played for both?</h2>
            <TeamPair pair={game.state.teams} teams={teams} />
            <PlayerSearch key={game.state.turn} pending={pending} onPick={player => void send('guess', player.id)} />
            <div className="round-actions"><button className="button secondary" disabled={pending || !game.state.skips} onClick={() => void send('skip')}>Skip ({game.state.skips})</button></div>
          </>}
          <Notice tone={game.state.feedback?.startsWith('Correct') ? 'success' : 'info'}>{game.state.feedback}</Notice>
        </section>}
        {error && <Notice tone="error">{error}</Notice>}
      </div>
      <Rules items={rules} />
    </div>
  </section>;
}
