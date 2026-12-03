# HoopKnowledge redesign progress

## Current phase

Design checkpoint after phases 1 and 2. The current-release audit and three isolated concepts are ready for review. Automatic goal execution is paused pending explicit design approval and release scope. The production goal is incomplete and deployment approval remains pending.

## Baseline

- Starting commit `bd2b293` on branch `work`. Production serves the same JS and CSS bundle filenames as the local baseline build.
- The active app contains Time Rush, 1v1 and Who Am I?, with 30 team entry points. Accounts, rankings, tasks, analytics and translations belong to an older release. Whether to restore that scope remains open.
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

## Approvals and deployment

- Design selection and legacy feature scope pending. After approval, begin the design system and implement the chosen direction across the confirmed screens. Production application code remains at the baseline.
- Deployment approval pending. No push, staging release or production deployment has been triggered.
- See [audit](AUDIT.md) and [baseline evidence](baseline/). Production verification, rollback rehearsal and release reporting remain pending.
