import { useEffect, useRef, useState } from 'react';
import { api, errorMessage, request, type Player, type Team } from './api';
import { PlayerSearch } from './PlayerSearch';
import { Notice, PageHeading, Rules, TeamMark } from './ui';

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
  const result = useRef<HTMLHeadingElement>(null);
  const [failedPhoto, setFailedPhoto] = useState('');
  const outcome = game?.state.result;
  useEffect(() => { if (outcome) result.current?.focus(); }, [outcome]);

  async function send(action: 'easy' | 'all' | 'guess' | 'reveal' | 'next', playerId?: string) {
    if (locking.current) return;
    locking.current = true;
    setPending(true);
    setError('');
    try {
      if (action === 'easy' || action === 'all') {
        setGame(await request<{ id: string; state: State }>('mystery', { team: team.abbr, difficulty: action }));
      } else if (game) {
        const next = await request<State>('mystery/' + game.id, { action, playerId, round: game.state.round });
        setGame({ id: game.id, state: next });
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      locking.current = false;
      setPending(false);
    }
  }

  const state = game?.state;
  const photo = state?.photoUnlocked && game ? api + '/v2/mystery/' + game.id + '/photo/' + state.round : '';
  return <section>
    <PageHeading title={team.name} back={{ to: '/teams', label: 'All teams' }}>
      <p>Who Am I? Follow the career clues and compare your guesses.</p>
    </PageHeading>
    <div className="game-layout">
      <div className="play-column">
        {!state ? <section className="panel game-start">
          <TeamMark abbr={team.abbr} />
          <div><h2>Choose your player pool</h2><p>Easy picks from a smaller pool. All players can draw from the full team pool.</p></div>
          <div className="round-actions">
            <button className="button" disabled={pending} onClick={() => void send('easy')}>Easy</button>
            <button className="button secondary" disabled={pending} onClick={() => void send('all')}>All players</button>
          </div>
          {pending && <Notice>Loading career clues…</Notice>}
        </section> : <>
          <section className="panel mystery-panel">
            <h2>Career path</h2>
            <ol className="career">{state.career.map((stint, index) => <li key={index}>
              <TeamMark abbr={stint.team} />
              <div><strong>{teams.find(item => item.abbr === stint.team)?.name ?? stint.team}</strong>
                {stint.years && <span>{stint.years}</span>}</div>
            </li>)}</ol>
            {state.awards && <dl className="awards">
              <div><dt>All-Star appearances</dt><dd>{state.awards.allStar ?? '—'}</dd></div>
              <div><dt>MVP awards</dt><dd>{state.awards.mvp ?? '—'}</dd></div>
              <div><dt>Titles</dt><dd>{state.awards.titles ?? '—'}</dd></div>
            </dl>}
            {photo && (failedPhoto === photo
              ? <p className="attempts">Photo hint unavailable.</p>
              : <img className="player-photo" width="130" height="95" src={photo} alt="Mystery player photo hint" onError={() => setFailedPhoto(photo)} />)}
            <p className="attempts" role="status">{state.wrong} incorrect {state.wrong === 1 ? 'guess' : 'guesses'}</p>
            {state.result ? <div className="round-result">
              <h2 tabIndex={-1} ref={result}>{state.result === 'solved' ? 'Correct!' : 'Answer revealed'}</h2>
              <p>{state.answer?.name}</p>
              <div className="round-actions">
                <button className="button" disabled={pending} onClick={() => void send('next')}>{pending ? 'Loading…' : 'Next player'}</button>
                <button className="button secondary" disabled={pending} onClick={() => setGame(undefined)}>Change difficulty</button>
              </div>
            </div> : <>
              <PlayerSearch key={state.round} pending={pending} onPick={player => void send('guess', player.id)} />
              {state.wrong >= 6 && <button className="button secondary" disabled={pending} onClick={() => void send('reveal')}>Reveal answer</button>}
            </>}
          </section>
          {state.guesses.length > 0 && <section className="panel comparisons" aria-labelledby="guesses">
            <h2 id="guesses">Your guesses</h2>
            {[...state.guesses].reverse().map(guess => <article className="guess" key={guess.id}>
              <h3>{guess.name}</h3>
              <dl>{guess.comparison.map(cell => <div data-match={cell.match} key={cell.label}>
                <dt>{cell.label}</dt><dd>{cell.value} <small>{markers[cell.match]}</small></dd>
              </div>)}</dl>
            </article>)}
          </section>}
        </>}
        {error && <Notice tone="error">{error}</Notice>}
      </div>
      <Rules title="Career clues" items={[
        ['Early hints', 'Career years unlock after the first miss. Awards unlock after three.'],
        ['Photo hint', 'A player photo can unlock after five misses.'],
        ['Reveal the player', 'After six misses, reveal the answer or keep guessing.']
      ]} />
    </div>
  </section>;
}
