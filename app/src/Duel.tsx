import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, type Team } from './api';
import { PlayerSearch } from './PlayerSearch';
import { Notice, PageHeading, Rules, Scoreboard, TeamPair } from './ui';

type State = { phase: 'idle' | 'waiting' } | { phase: 'room'; code: string } | {
  phase: 'playing' | 'finished'; teams: string[]; turn: number; score: number; opponentScore: number;
  target: number; attempts: number; voted: boolean; opponentVoted: boolean; won?: boolean; feedback?: string;
};

export function Duel({ teams }: { teams: Team[] }) {
  const [socket, setSocket] = useState<ReturnType<typeof io>>();
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState<State>({ phase: 'idle' });
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [length, setLength] = useState(7);
  const result = useRef<HTMLHeadingElement>(null);
  const phase = state.phase;
  useEffect(() => { if (phase === 'finished') result.current?.focus(); }, [phase]);

  useEffect(() => {
    const client = io(api, { autoConnect: false });
    client.on('connect', () => { setConnected(true); setError(''); });
    client.on('disconnect', () => {
      setConnected(false);
      setState({ phase: 'idle' });
      setError('Connection lost. Join again when connected.');
    });
    client.on('connect_error', () => setError('Could not connect. Retrying…'));
    client.on('duel:state', (next: State) => { setState(next); setError(''); });
    client.on('duel:error', setError);
    setSocket(client);
    client.connect();
    return () => { client.removeAllListeners(); client.disconnect(); };
  }, []);

  function emit(event: string, payload?: unknown) {
    if (!socket?.connected) return;
    setError('');
    socket.emit(event, payload);
  }

  return <section>
    <PageHeading title="1v1"><p>Race an opponent to name the player who connects two teams.</p></PageHeading>
    {!connected && !error && <div className="connection-notice"><Notice>Connecting to the match server…</Notice></div>}
    <div className="game-layout">
      <div className="play-column">
        {state.phase === 'idle' && <>
          <section className="panel game-start quick-match">
            <div><h2>Quick match</h2><p>Join the queue for a best-of-seven series.</p></div>
            <button className="button accent" disabled={!connected} onClick={() => emit('duel:queue')}>Find an opponent</button>
          </section>
          <section className="panel private-room">
            <h2>Private rooms</h2>
            <div className="private-options">
              <div>
                <label htmlFor="series-length">Series length</label>
                <select id="series-length" value={length} onChange={event => setLength(Number(event.target.value))}>
                  {[1, 3, 5, 7].map(value => <option key={value} value={value}>Best of {value}</option>)}
                </select>
                <button className="button secondary" disabled={!connected} onClick={() => emit('duel:create', length)}>Create private room</button>
              </div>
              <form onSubmit={event => { event.preventDefault(); emit('duel:join', code); }}>
                <label htmlFor="room-code">Room code</label>
                <input id="room-code" value={code} onChange={event => setCode(event.target.value)} maxLength={8} required
                  placeholder="8-character code" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={Boolean(error && connected)} />
                <button className="button secondary" disabled={!connected || code.trim().length !== 8}>Join room</button>
              </form>
            </div>
          </section>
        </>}
        {state.phase === 'waiting' && <section className="panel game-start">
          <div><h2>Finding an opponent</h2><p role="status">Waiting for another player in the quick match queue.</p></div>
          <button className="button secondary" disabled={!connected} onClick={() => emit('duel:leave')}>Leave queue</button>
        </section>}
        {state.phase === 'room' && <section className="panel game-start">
          <div><h2>Private room ready</h2><p role="status">Share this code with your opponent. The match starts when they join.</p></div>
          <p className="room-key"><span className="sr-only">Room code </span>{state.code}</p>
          <button className="button secondary" disabled={!connected} onClick={() => emit('duel:leave')}>Close room</button>
        </section>}
        {(state.phase === 'playing' || state.phase === 'finished') && <section className="panel play-panel" aria-label={state.phase === 'finished' ? 'Match result' : 'Current round'}>
          <Scoreboard items={[
            { label: 'You', value: state.score },
            { label: 'Opponent', value: state.opponentScore },
            { label: 'First to', value: state.target }
          ]} />
          {state.phase === 'finished' ? <div className="round-result">
            <h2 tabIndex={-1} ref={result}>{state.won ? 'You won' : 'You lost'}</h2>
            <button className="button" disabled={!connected} onClick={() => emit('duel:leave')}>Back to lobby</button>
          </div> : <>
            <h2 className="round-prompt">Who played for both?</h2>
            <TeamPair pair={state.teams} teams={teams} />
            <p className="attempts">{state.attempts} {state.attempts === 1 ? 'attempt' : 'attempts'} left this round</p>
            <PlayerSearch key={state.turn} disabled={!connected || state.attempts === 0}
              onPick={player => emit('duel:play', { action: 'guess', playerId: player.id, turn: state.turn })} />
            <div className="round-actions">
              <button className="button secondary" disabled={!connected || state.voted} onClick={() => emit('duel:play', { action: 'skip', turn: state.turn })}>
                {state.voted ? 'Skip vote sent' : state.opponentVoted ? 'Agree to skip' : 'Vote to skip'}
              </button>
              <button className="button secondary leave-match" disabled={!connected} onClick={() => emit('duel:leave')}>Leave match</button>
            </div>
          </>}
          <Notice>{state.feedback}</Notice>
        </section>}
        {error && <Notice tone="error">{error}</Notice>}
      </div>
      <Rules items={[
        ['Win each round', 'The first correct guess earns the point.'],
        ['Two attempts', 'Both players get two guesses per round.'],
        ['Skip a matchup', 'Vote to skip if you’re stuck. The round advances when each player has voted to skip or used both guesses.']
      ]} />
    </div>
  </section>;
}
