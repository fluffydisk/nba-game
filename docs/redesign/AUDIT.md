# HoopKnowledge baseline audit

December 3, 2026 · checkout `bd2b293` · production API release `v2`

## What is live

The production homepage audited on December 3 served the same hashed JS and CSS filenames produced by the audited checkout. The API health check reported `v2`. This is the account-free release introduced in `8d7cc00`. It serves 30 team entry points and three games. The source before that replacement is a separate product baseline.

| Screen or route | Existing behavior to carry forward |
| --- | --- |
| `/` | Three game entrances, persistent mode navigation and legal links. |
| `/time-rush` | Intro, 60-second run, team-pair prompt, player search, difficulty-dependent points and time, five-second penalty, two initial skips, bonus skip after three correct answers in a row, retry and final score. |
| `/1v1` | Connection status, public quick queue (best of seven), private room create/join by eight-character code, BO1/3/5/7, two wrong guesses per round, skip voting, server-authoritative scores, forfeit and result states. |
| `/teams`, `/team-hub`, `/team-hub.html`, `/teams.html` | Searchable 30-team directory. The last three aliases redirect to the canonical route on Firebase Hosting. |
| `/:teamSlug` | 30 catalog-backed Who Am I? entry points. Easy and All players, career path, comparison guesses, career years after the first miss, awards after three, photo after five where available, answer reveal after six, solved/revealed results and next player. |
| `/impressum`, `/datenschutz` | Standalone German legal and privacy documents. Firebase clean URLs handle the HTML extensions. |
| Unknown app paths | In-app missing-page UI. Firebase SPA fallback returns HTTP 200 on an unknown route. |
| `/sw.js`, `/robots.txt`, `/sitemap.xml` | Cache retirement, crawler guidance and canonical URLs. The build generates the sitemap from the catalog. |

The browser baseline covers every unique entry screen and representative game states. All 30 team slugs share the same React screen. The catalog test verifies a playable Easy and All players option for every team. Legal pages have their own CSS and an independent render path.

### Earlier release

The legacy revision `ae6490c` contains Firebase Auth and Firestore, a rules file, profile/wallet, game history, rankings and scores, daily and weekly challenges, analytics (including Firestore's `daily_analytics`), settings, local audio, sharing and an admin surface. Its translation source includes English, Turkish, German, Spanish and French. The migration notes record the deliberate exclusion of those features from v2 while keeping hosting and existing data in place. The active gameplay UI is English, the two legal documents are German, and the current build has no language switcher, analytics instrumentation, sign-in or database client. No authenticated scenario exists on the active release. Live Firestore rules, data, and legacy credentials were outside this read-only audit.

The redesign concepts cover the current release. Restoring legacy account and persistence features needs a scope decision because it crosses the brief's backend and data boundaries.

## Architecture and delivery

- **Browser.** Vite, TypeScript, React 19, React Router 7 and Socket.IO Client 4. A single initial entry statically imports all three games. Shared player search debounces by 180 ms, submits on selection or Enter, and calls the REST API. Team routes share a catalog request. No active client-side Firebase SDK or persistent scoring state.
- **Server.** Node 22+, Express 5 and Socket.IO 4. `/healthz` reports the release. Under `/v2` the server exposes the team and player catalogs, Time Rush and Mystery session APIs, and a gated image endpoint. Multiplayer state is delivered via Socket.IO. The JSON catalog contains 30 teams and 4,838 player records. Game sessions and matchmaking live in memory. HTTP sessions expire after 30 minutes and Render restarts interrupt active matches. The photo endpoint fetches a size-limited image from the NBA CDN once the hint unlocks.
- **Configuration.** `VITE_API_ORIGIN` controls the frontend API origin. The production default is `https://api.hoopknowledge.com` and the local default is port 3000. The backend accepts its configured `WEB_ORIGINS` and honors `PORT`. No dependency or hosting configuration was changed during the audit.
- **Delivery.** Firebase Hosting serves `app/dist` from project `nba-project-3f550`. Production assets have immutable caching and HTML revalidates. The `main` workflow installs dependencies, tests, builds, waits for API v2, then deploys live. A separate workflow creates Firebase previews for eligible same-repository PRs. Render hosts the existing API. The repository has no active Render Blueprint. Deployment permission and rollback access remain unverified.

## Visual and interaction findings

| Area | Observed baseline | Redesign implication |
| --- | --- | --- |
| Brand and hierarchy | System typography, pale blue-gray backgrounds, default-looking text links, and three equal home cards. Gameplay, legal and navigation have little shared brand expression. | Give the mode chooser a point of view and give score, timer, and current prompt stronger roles. |
| Navigation | Header fits the tested width but its links are visually small and have no active-route cue. The mobile directory becomes a 30-row list. | Provide touch-sized mode links, visible location, and quick scanning and filtering. |
| Game feedback | Basic pills carry the timer and score. Waiting, answer feedback and results use similar plain text. Loading for non-home routes starts with “Loading teams…” even in Time Rush and 1v1. | Reserve space for changing metrics and feedback, distinguish lobby and game states, and make the next action clear. |
| Onboarding | Time Rush and Duel each get one paragraph. Mystery comparison hints appear only after entering the mode. Guest play already removes a sign-in barrier. | Keep direct entry and explain score/penalty, skip and hint rules in the screen where they matter. |
| Accessibility | Baseline has native controls, headings, visible focus, and announcement roles for some states. There is no skip link or route-heading focus management. The debounced result list exposes ordinary buttons and Enter picks the first result without an explicit selected state. | Add keyboard route handling, check announced state changes, and validate search using a repeatable keyboard journey. |
| Performance | The same 314.07 kB JS bundle ships on all game entry points, including Socket.IO on the home screen. Styling is only 2.15 kB. Non-home routes depend on a catalog request. | Preserve fast initial paint while measuring route-level loading, code splitting, and media budgets. |

### Pre-existing issues

| Issue | Evidence |
| --- | --- |
| Unknown route soft 404 | An unknown production path returned HTTP 200 while the rendered heading was “Page not found.” |
| Missing favicon asset | Production `/favicon.ico` returns the HTML fallback with HTTP 200 and `Content-Type: text/html`. The current HTML declares no icon. |
| Low discoverability of match actions | The baseline renders quick queue, series setup, private join, connection error and forfeit on the same plain page, with little separation between management and action controls. |
| No explicit active mode state | The three header links render without active-route styling or `aria-current` in the active app. |

No redesign regressions apply at this checkpoint. The audit did not exercise the older backend or write live game data.

## Browser evidence and performance

- Playwright MCP captured eight unique screens over two environments and at widths 1440 and 390. Ten additional local screenshots show Time Rush play, Mystery play, 1v1 room, active match and result in both viewport sizes.
- Local MCP smoke checks passed on desktop and mobile for Rush start/search/submission/skip, Mystery start/submission, and two-tab private room creation, joining and forfeit results. Three existing backend tests passed and the production build passed. Full scoring, timeout and matchmaking journeys are still part of implementation QA.
- Chrome DevTools MCP opened both environments and gathered network requests, console messages, traces and Lighthouse accessibility audits. All timings below are single lab observations. Production and local Vite development are different builds and should be compared only to later runs in the same conditions.

| Homepage check | Production desktop | Local dev desktop |
| --- | ---: | ---: |
| Cold reload trace, unthrottled LCP | 251 ms | 269 ms |
| Cold reload trace, CLS | 0.00 | 0.00 |
| Lighthouse Accessibility, desktop | 100 | 100 |
| Lighthouse Accessibility, mobile | 100 | 100 |

The production mobile trace at 390×844, Slow 4G and 4× CPU slowdown recorded **1,900 ms LCP**, including 1,802 ms of render delay, and **0.00 CLS**. The production Time Rush, 1v1, Teams and Lakers entry pages showed no Chrome console warnings or errors in this read-only inspection. Raw traces and Lighthouse JSON are included in the baseline directory.

The Chrome DevTools MCP Lighthouse tool excludes its Performance category. A supplementary Lighthouse 13.6 CLI run recorded **100/100 Performance** on both desktop and mobile, with simulated LCP of 318 ms and 833 ms respectively and CLS of 0 on both. These scores use Lighthouse's simulation and should be compared with the same presets. Valid field INP was unavailable. The Lighthouse accessibility scores apply to the homepage and cover automated checks.

## Tooling and the detector report

The four named tools were absent from the exposed session registry. Actual Playwright MCP (`0.0.86`) and Chrome DevTools MCP (`1.15.0`) calls were made through an isolated stdio MCP transport. Impeccable (`1b869a1`, skill 4.13.1) and UI/UX Pro Max (`eceaaca`) were recovered from upstream and used in place of session-installed copies. The baseline uses Impeccable's audit and fresh desktop/mobile live URL scans, plus a source scan. Each new detector JSON contains zero findings. The visual review records shortcomings the detector did not flag.

The previously generated detector report was absent from the available workspace, downloads and tracked Git history. Fresh detector artifacts are explicitly named so the original can still be archived separately when located.

[Baseline evidence](baseline/) · [Concept review](CONCEPTS.md) · [Progress](PROGRESS.md)
