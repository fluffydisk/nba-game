# Coach’s Board pre-production review

The approved redesign covers HoopKnowledge’s current release. The candidate passed pre-production verification in the Firebase Hosting emulator and is awaiting deployment approval. Production still serves the v2 baseline frontend.

## What changed

- The tactical matchup diagram and three equal-weight mode entries explain the product from the homepage. The diagram stays out of live rounds.
- Time Rush, 1v1 and Who Am I? use compact score displays, real team and player names, labeled controls, and distinct lobby, round and result states. Player search supports keyboard selection and retains the existing debounce and API.
- Team browsing supports filtering by team name and abbreviation. All 30 team entry points, the two German legal documents, legacy directory redirects and the missing-page state remain available.
- The active backend, catalog, gameplay rules, Firebase project and hosting configuration are unchanged in the release diff. The approved scope is the guest-play product. The older account, ranking, translation and challenge systems stay outside this release.
- The frontend splits game routes so the homepage defers the multiplayer client. The design uses locally hosted OFL fonts, a preloaded display face, and a single initial CSS bundle.

## Screenshots

| Surface | Production before | Candidate desktop | Candidate mobile |
| --- | --- | --- | --- |
| Homepage | [Home](baseline/production-desktop-home.webp) | [Home](review/final/home-1440.webp) | [Home](review/final/home-390.webp) |
| Team browser | [Teams](baseline/production-mobile-teams.webp) | [Teams](review/final/teams-1440.webp) | [Teams](review/final/teams-390.webp) |
| Time Rush round | [Local round](baseline/development-desktop-rush-playing.webp) | [Round](review/final/desktop-rush-round.webp) | [Round](review/final/mobile-rush-round.webp) |
| 1v1 | [Lobby](baseline/production-desktop-duel.webp) | [Private room](review/final/desktop-duel-room.webp) | [Round](review/final/mobile-duel-round.webp) |
| Who Am I? | [Local clues](baseline/development-mobile-mystery-playing.webp) | [Clues](review/final/desktop-mystery-round.webp) | [Reveal](review/final/mobile-mystery-result.webp) |
| Legal and privacy | [Privacy](baseline/production-desktop-privacy.webp) | [Legal notice](review/final/legal-notice-1440.webp) | [Privacy](review/final/privacy-390.webp) |

## Verification

- **Production build and server tests.** TypeScript and Vite built successfully, and all three existing server tests passed. The full diff against the currently deployed commit `bd2b293` was reviewed. A scan of newly added release source matched no common credential patterns. API, catalog, Firebase config, and deployment workflows have no diff.
- **Playwright MCP.** All eight entry-screen types passed at 360, 390, 768, 1024, 1440 and 1920px. Also passed all 30 team entry points, all three legacy directory redirects, loading and retry after an intercepted failed request, empty search, keyboard navigation and a reduced-motion smoke check. Desktop and mobile games were exercised against a real local API for Time Rush scoring, skips and browser-clock expiry, Mystery hints, reveal and next-player progression, and 1v1 create/join, scoring, quick queue, shared skips and forfeit. [Hosting tests](review/final/hosting-checks.txt) · [Gameplay tests](review/final/gameplay-checks.txt)
- **Chrome DevTools MCP.** Checked the compiled homepage, gameplay, legal routes, request traffic, console output and cold-load traces. The running Time Rush snapshot scored 100 Lighthouse Accessibility. No errors appeared in the inspected route and round checks. [Chrome DevTools evidence](review/final/devtools-routes.txt)
- **Design review.** Applied Impeccable and UI/UX Pro Max to type, hierarchy, control feedback and focus. Desktop and mobile visual reviews led to the quick-match copy contrast fix and answer-focus refinement. Two minor line-wrap advisories per viewport were resolved. The final Impeccable desktop, mobile and source scans reported zero findings. [Final evidence](review/final/)

## Performance and known limits

The comparisons use the compiled baseline and candidate, the same browser tooling and gzip delivery on loopback. Mobile Chrome DevTools traces use a 390×844 viewport, Slow 4G and 4× CPU slowdown. They are lab observations and should be reproduced on the live domain after deployment.

| Measure | Baseline | Coach’s Board |
| --- | ---: | ---: |
| DevTools MCP desktop LCP, unthrottled | 294 ms | 200 ms |
| DevTools MCP mobile LCP, Slow 4G and 4× CPU | 2,094 ms | 2,031 ms |
| DevTools MCP CLS, desktop and mobile | 0.00 | 0.00 |
| Lighthouse Performance, desktop and mobile | 100 / 100 | 100 / 100 |
| Lighthouse Accessibility, homepage desktop and mobile | 100 / 100 on production baseline | 100 / 100 |

Chrome DevTools MCP supplied the traces and accessibility scores. A supplementary Lighthouse CLI run measured the Performance category that the MCP Lighthouse tool excludes. [Raw traces and reports](review/performance/)

- Initial compressed JavaScript dropped from **99.32 kB to 85.80 kB**. The design adds about **50 kB** of local WOFF2 fonts. No game code is included in the initial homepage payload beyond shared UI.
- Valid field INP was unavailable. The unknown-route page still returns HTTP 200 under the existing Firebase SPA rewrite.
- In the Cloud environment, the unchanged optional NBA CDN photo fetch initially returned 502 because Node needed the environment’s outbound proxy. The browser displayed the fallback message, and the same endpoint returned a valid PNG when tested on an isolated local server with the proxy enabled. Verify the hint on production as part of the rollout. Gameplay and text clues worked throughout.
- The original historical Impeccable report was unavailable. The audit preserves separately labeled fresh baseline scans.

## Deployment and rollback

1. After explicit production approval, recheck GitHub `main`, API v2 health, and the production baseline asset hashes. Confirm the release commit and current Firebase Hosting release in the project’s release history.
2. Push the reviewed branch, use the repository’s pull-request and check workflow, then merge with the existing branch protection. The last production workflow for `bd2b293` succeeded. A branch push dry-run succeeded without changing the remote. [Previous Firebase Hosting deploy](https://github.com/fluffydisk/nba-game/actions/runs/46786746622)
3. Monitor the existing GitHub Actions workflow. It runs the tests and build, waits for API v2, and publishes to the Firebase Hosting live channel. Keep the existing Firebase and Render targets.
4. Verify `https://hoopknowledge.com` independently with Playwright MCP and Chrome DevTools MCP. Check actual production asset hashes, required routes, desktop and mobile layouts, isolated guest game sessions, network and console state, and a comparable cold mobile performance trace.
5. For a critical regression, use Firebase Hosting’s release history to restore the previous healthy version, then verify the baseline asset hashes and key routes via both MCPs. If console rollback access is unavailable, revert the release merge on `main` through the repository workflow and track the redeploy. Fix the regression and review the new release candidate before retrying production. A rollback leaves the goal incomplete.
