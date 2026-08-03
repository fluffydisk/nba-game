# Player data patcher

`fetch_players.py` fills only empty fields in `server/data/master-players.json` from NBA's official statistics API. It preserves the existing internal `id` values; a resolved official id is stored separately as `nba_person_id`.

Run these commands from the project root with a Python environment that has the requirements installed:

```powershell
python -m pip install -r server/scripts/requirements.txt
npm run patch-players:dry
npm run patch-players:limit
npm run patch-players
```

`--limit` and `--full` never overwrite the source. They create `data/master-players.patched.json`, which should be checked before applying. To update the live source and create a timestamped `*.bak` backup in `server/data` without repeating the API requests, run:

```powershell
npm run patch-players:apply
```

The running Node server reads the master JSON at startup, so restart it after applying the patch. Name matches that could not be verified, and NBA API failures, are written to `server/data/patch-errors.json`; retry the former with `--fuzzy` after reviewing that file.

`--fuzzy` uses the existing review file as its input, so it retains successful full-pass patches while it retries only the unmatched records.

NBA's API can throttle requests. The full run makes up to two requests per incomplete player, deliberately waits between requests, and can take over an hour. For records that remain unmatched, use a reviewed manual CSV/JSON override as a fallback rather than mapping on surname alone.
