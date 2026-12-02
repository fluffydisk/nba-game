import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api, type Team } from './api';
import { PlayerSearch } from './PlayerSearch';
import { TeamPair } from './Rush';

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
    <h1>1v1</h1>
    {!connected && <p role="status">Connecting to the match server…</p>}
    {state.phase === 'idle' && <>
      <p>Race to name the player who connects two teams.</p>
      <button disabled={!connected} onClick={() => emit('duel:queue')}>Quick match</button>
      <div className="actions">
        <label>Series <select value={length} onChange={event => setLength(Number(event.target.value))}>
          {[1, 3, 5, 7].map(value => <option key={value} value={value}>Best of {value}</option>)}
        </select></label>
        <button disabled={!connected} onClick={() => emit('duel:create', length)}>Create private room</button>
      </div>
      <form className="actions" onSubmit={event => { event.preventDefault(); emit('duel:join', code); }}>
        <label>Room code <input value={code} onChange={event => setCode(event.target.value)} maxLength={8} required /></label>
        <button disabled={!connected || code.trim().length !== 8}>Join room</button>
      </form>
    </>}
    {state.phase === 'waiting' && <p role="status">Waiting for an opponent…</p>}
    {state.phase === 'room' && <p role="status">Share room code <strong>{state.code}</strong> with your opponent.</p>}
    {(state.phase === 'playing' || state.phase === 'finished') && <>
      <div className="metrics"><span>You {state.score}</span><span>Opponent {state.opponentScore}</span><span>First to {state.target}</span></div>
      {state.phase === 'finished' ? <h2>{state.won ? 'You won' : 'You lost'}</h2> : <>
        <TeamPair pair={state.teams} teams={teams} />
        <p>{state.attempts} attempts left this round</p>
        <PlayerSearch key={state.turn} disabled={!connected || state.attempts === 0}
          onPick={player => emit('duel:play', { action: 'guess', playerId: player.id, turn: state.turn })} />
        <button disabled={!connected || state.voted} onClick={() => emit('duel:play', { action: 'skip', turn: state.turn })}>
          {state.voted ? 'Skip vote sent' : state.opponentVoted ? 'Agree to skip' : 'Vote to skip'}
        </button>
      </>}
      <p role="status">{state.feedback}</p>
    </>}
    {state.phase !== 'idle' && <button disabled={!connected} onClick={() => emit('duel:leave')}>
      {state.phase === 'finished' ? 'Back to lobby' : 'Leave'}
    </button>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
