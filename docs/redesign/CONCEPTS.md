# HoopKnowledge concept review

All three browser-renderable previews cover the mode chooser, a sample Time Rush round, the 1v1 entrance and team filtering. The previews use isolated content under `docs/redesign/concepts/`. A sample round responds to a guess or skip. The production API, accounts and rankings are outside the prototypes.

| Direction | Layout and identity | Strength | Trade-off |
| --- | --- | --- | --- |
| **A · Arena Ticket** | An arena admission stub with floodlit green, ticket-stock yellow, and condensed Barlow typography. A single large Time Rush ticket sits above two compact mode links. Score and clock use strong tabular numerals. | Immediate competitive feel. The timer, feedback and next action have a clear visual order. The stub translates cleanly to phone layouts. | The homepage favors Time Rush as the default solo entry. 1v1 and Team Mode need enough visual weight for returning players. |
| **B · Courtside Press** | A cream and oxblood sports cover with Playfair display typography, an original outdoor-court image and a ruled game index. In the round, the same rules and type scale frame the matchup. | Most distinctive photography and editorial voice. The indexed layout can support team stories and challenge content if those return. | On mobile the cover takes space before the full mode list. Photography carries an asset budget and some interactions could feel quieter than the gameplay calls for. |
| **C · Coach’s Board** | A cobalt strategy board on pale slate with heavy Archivo type, a real court diagram, split team markers and a compact rail for the other modes. | Shows the connection mechanic before the first click and gives teams and matchups a recognizable pattern. | The example board takes space on narrow screens. Future screens need simpler treatments where the diagram doesn't explain a decision. |

**Recommendation: A · Arena Ticket.** It gives HoopKnowledge a recognizable visual identity and translates most directly into the controls players use repeatedly. C is strongest if teaching the connection mechanic on the homepage is the top priority. B puts the most emphasis on basketball culture and photography.

## Screenshots

| Direction | 1440px homepage | 390px homepage | 1440px round | 390px round |
| --- | --- | --- | --- | --- |
| Arena Ticket | [Home](concepts/screens/arena-1440-home.webp) | [Home](concepts/screens/arena-390-home.webp) | [Round](concepts/screens/arena-1440-rush.webp) | [Round](concepts/screens/arena-390-rush.webp) |
| Courtside Press | [Home](concepts/screens/editorial-1440-home.webp) | [Home](concepts/screens/editorial-390-home.webp) | [Round](concepts/screens/editorial-1440-rush.webp) | [Round](concepts/screens/editorial-390-rush.webp) |
| Coach’s Board | [Home](concepts/screens/board-1440-home.webp) | [Home](concepts/screens/board-390-home.webp) | [Round](concepts/screens/board-1440-rush.webp) | [Round](concepts/screens/board-390-rush.webp) |

## Review notes

- Impeccable product and visual-world exploration treated the mode chooser as an app entry. Basketball admission stubs, magazine layouts and coach diagrams drove the compositions. The visible hierarchy and interaction flowed from the game modes, with no fabricated live statistics or testimonials.
- UI/UX Pro Max's web trivia query informed the use of strong display lettering and clear action states. Its generic testimonial landing pattern was discarded because the homepage is a game entry point. Its targeted touch and interaction guidance informed minimum control heights, visible focus and mobile navigation.
- Playwright MCP checked the four prototype screens in all three directions at 360, 390, 768, 1024, 1440 and 1920px. The checks assert the page title exists, fonts and images are ready and the document has no horizontal overflow. A sample answer and skip were exercised in each theme. The review page, skip link and keyboard answer submission also passed. The visual pass informed the final heading hierarchy, mobile type and spacing.
- Prototype assets use SIL Open Font License fonts, with licenses included. The Courtside Press photograph was generated for this exploration. The preview code and documentation live outside Firebase's publish directory.

## Opening a prototype

The isolated preview server uses port 4173. The starting query is `?concept=arena`, `?concept=editorial` or `?concept=board`. Each mode link opens the related preview. The [review page](concepts/review.html) links to all three directions. It can be opened locally with the preview files and assets alongside it.
