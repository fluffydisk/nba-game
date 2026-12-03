import { Link } from 'react-router-dom';
import { CourtLines, Icon, modeLinks } from './ui';

export function Home() {
  return <section className="home">
    <div className="home-intro">
      <h1>NBA trivia. <br />Know the connection.</h1>
      <p>Race the clock, challenge an opponent, or trace an NBA career.</p>
    </div>

    <section className="mode-section" aria-labelledby="mode-title">
      <h2 id="mode-title">Choose your game</h2>
      <ul className="mode-list">
        {modeLinks.map(mode => <li key={mode.path}>
          <Link className="mode-link" to={mode.path}>
            <span className="mode-icon"><Icon name={mode.icon} /></span>
            <span className="mode-copy">
              <strong>{mode.title}</strong>
              <span className="mode-format">{mode.format}</span>
              <span className="mode-detail">{mode.detail}</span>
            </span>
            <Icon name="arrow" />
          </Link>
        </li>)}
      </ul>
    </section>

    <figure className="example-board">
      <div className="example-label">Example matchup</div>
      <div className="example-court">
        <CourtLines />
        <div className="example-team example-first"><span>LAL</span>Los Angeles Lakers</div>
        <div className="example-team example-second"><span>MIA</span>Miami Heat</div>
        <div className="example-path" aria-hidden="true" />
        <div className="example-question">Who played for both?</div>
      </div>
      <figcaption>In Time Rush and 1v1, name a player who played for both teams.</figcaption>
    </figure>
  </section>;
}
