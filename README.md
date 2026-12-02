# HoopKnowledge

Three account-free NBA games. React and TypeScript render the browser interface. A Node and Socket.IO service owns the game rules and state.

## Local development

Use Node 22 or later. Run `npm ci --prefix server` and `npm ci --prefix app`, then open two terminals.

```sh
npm start --prefix server
npm run dev --prefix app
```

Open http://localhost:5173. Run `npm test --prefix server` and `npm run build --prefix app` before releasing.

## Structure

- `app/src/` contains the three screens and a shared player picker. `VITE_API_ORIGIN` overrides the build's API origin.
- `server/src/catalog.js` validates and indexes the imported team and player content at startup. The browser only receives player identifiers and names from search.
- `server/src/rush.js`, `mystery.js` and `duel.js` each own one game's state transitions. HTTP and Socket.IO carry state snapshots.
- `server/data/` is the input catalog. Team abbreviations link players to teams. Public team routes use the explicit team slugs.
- [Product analysis](ANALIZ.md) records the release scope. [Previous site map](LEGACY-SITE-MAP.md) documents the retired version.

Firebase Hosting serves the Vite build. Render runs `node server.js` from `server/` and listens on `PORT`. `WEB_ORIGINS` optionally sets the comma-separated allowed browser origins. The initial deployment assumes one Render instance and uses temporary game sessions. Firebase authentication and database credentials are unnecessary for this release.
