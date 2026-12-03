# HoopKnowledge redesign progress

## Current phase

Pre-production approval checkpoint. Coach’s Board and the current three-mode release were approved on December 3, 2026. Build, visual review and local validation are complete. Production deployment approval is pending.

## Baseline

- Starting commit `bd2b293` on branch `work`. Production serves the same JS and CSS bundle filenames as the local baseline build.
- The active app contains Time Rush, 1v1 and Who Am I?, with 30 team entry points. Accounts, rankings, tasks, analytics and translations belong to an older release. Legacy scope is outside this release.
- Playwright MCP 0.0.86 and Chrome DevTools MCP 1.15.0 respond through a temporary MCP stdio client. The required skills were loaded from their upstream repositories, Impeccable `1b869a1` and UI/UX Pro Max `eceaaca`.
- Three server tests passed. The frontend build passed after installing the locked dependencies.
- Playwright MCP captured 42 baseline screenshots and validated local gameplay smoke journeys. Chrome DevTools MCP recorded desktop LCP of 251 ms and mobile LCP of 1,900 ms for production, with CLS of 0.00 in both traces. Lighthouse scored the production home 100 for accessibility through MCP and 100 for performance using a supplementary CLI run. Field INP was unavailable.
- The previous Impeccable report is missing from the accessible workspace and Git history. A fresh scan is recorded separately.

## Design review

- A · Arena Ticket focuses on quick entry and clear gameplay controls. Recommended.
- B · Courtside Press focuses on editorial identity and original photography.
- C · Coach’s Board explains the team connection mechanic visually.
- Playwright MCP checked four prototype screens in all three concepts at six widths and exercised the Time Rush sample. Twelve final screenshots show desktop and mobile home and round states.
- See [the comparison and screenshots](CONCEPTS.md). The prototypes use isolated sample content.
- The extracted preview ZIP passed Playwright MCP checks for all three concepts, including local fonts, images, and a sample answer, with external requests blocked. Cloud Chromium policy prevented direct file URL validation, so the extracted files were served over loopback for the check.

## Implementation

- [Design system](../../DESIGN.md) defines semantic tokens, typography, spacing, navigation, controls and play-state components.
- Site shell, balanced mode chooser, and team filtering use the Coach’s Board foundation. Mode routes load their own modules.
- Time Rush, 1v1, Mystery, the legal pages and their state transitions use the shared design system. Court artwork is confined to the homepage example.
- Stage 1 passed Playwright MCP navigation, keyboard and directory checks at all six widths. Chrome DevTools MCP confirmed clean console output and a lazy-loaded directory.
- Stage 2 passed Playwright MCP desktop and mobile journeys against the local game API for timed play, keyboard answers, hints and reveal, and two-player matchmaking and scoring. Impeccable's source scan had zero findings before the final pass. Visual review found and fixed low contrast in the quick-match description.
- The production build and existing server tests pass. The Firebase Hosting emulator passed all 48 screen-and-width checks, 30 team entry points, 3 legacy redirects and desktop and mobile journeys.
- Final Impeccable scans reported zero findings on source and on the desktop and mobile entry screens. [Review evidence](review/final/)
- Comparable local DevTools MCP traces measured 200 ms desktop and 2,031 ms throttled mobile LCP, with CLS of 0.00 at both widths. Lighthouse homepage Performance and Accessibility scored 100 on desktop and mobile. [Performance evidence](review/performance/)

## Approvals and deployment

- Coach’s Board approved for the active three-mode release. Use the strongest tactical treatment on the homepage and mode selection. Use restrained, readable play screens with scores and controls first.
- Deployment approval pending. No push, staging release or production deployment has been triggered.
- See the [pre-production report](PREPRODUCTION.md), [audit](AUDIT.md) and [baseline evidence](baseline/). After approval, use the existing GitHub Actions and Firebase Hosting release path, then verify the public production site with both MCPs.
