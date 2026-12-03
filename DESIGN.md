# HoopKnowledge design system

## Coach’s Board

Approved December 3, 2026 for the current three-mode release. Treat the home page as a mode chooser. A court diagram explains the shared-player question without suggesting a live score or match. Time Rush, 1v1 and Who Am I? receive equal-weight entrances. Use court lines in the home example. Use plain team markers and text in live matchups. Keep rules, settings and legal pages quiet.

## Color and type

Use the semantic properties in `app/public/design.css`. Pale slate is the page ground, ink is deep navy, cobalt identifies the active play surface, and yellow marks key actions against cobalt. Paper surfaces hold forms, hints and results. Feedback has dedicated success, warning and danger palettes. Every cue also has a text label. Blue links and focus rings remain visible against the light ground, with a yellow focus ring on cobalt.

Archivo 900 is the display and scoreboard face. DM Sans 400–700 is the body, control and navigation face. Match stats use tabular numbers. Clamp page titles from 36 to 64px and home display to 82px, down to action and metadata text with 14–16px body sizing. Legal copy and rules stay within a readable measure. Both SIL OFL fonts are served locally.

## Spacing and layout

Spacing follows 4/8/12/16/24/32/48/64px steps with fluid page gutters. Content caps at 1184px. A playing surface can sit beside a rules rail above 860px. Forms and rules stack at narrower sizes. The mode chooser moves the diagram below the three entrances on phones. Navigation wraps to a separate row and stays in the normal document flow. Use 3–8px radii, 1px rules and shared alignment rather than elevation.

## Components and states

| Component | Contract |
| --- | --- |
| Navigation | Persistent links to all three modes, active state and a skip link. Route changes move keyboard focus to the main section. |
| Mode tiles | Each link carries a title, format and short rule. Equal hierarchy and real destinations. |
| Primary, accent and secondary controls | Cobalt on paper, yellow on cobalt, and outlined secondary. Minimum 44px height. Distinct hover, focus and disabled states. |
| Inputs and filters | Persistent labels. Answer search provides immediate loading and empty feedback, actionable results and Arrow/Enter/Escape navigation. |
| Matchups and scores | Pair chips use real catalog abbreviations and full names. Scores use labeled numeric cells. Timer stays visible and changes tone under 10 seconds. Feedback is announced separately. |
| Team selector | Search by name and code. Team rows use the same markers as play plus a clear link affordance. |
| Loading, error and empty | A consistent panel maintains structure. Recoverable errors offer a retry or a clear route back. Pending controls retain their labels or explain the operation. |
| Success and results | Name the outcome and keep the final score legible. Put the replay, next puzzle or lobby return action in the result. |
| Dialogs | The active release uses inline states and forms. If a dialog is needed later, use a native `dialog`, a heading, Escape dismissal and restored trigger focus. |
| Motion | Short color transitions only. Respect reduced motion. Timer changes are read on demand and do not announce every tick. |
