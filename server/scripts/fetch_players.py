#!/usr/bin/env python3
"""Patch incomplete NBA player records from NBA's official statistics API.

The script intentionally does not modify ``master-players.json`` by default:

    python scripts/fetch_players.py --dry-run
    python scripts/fetch_players.py --limit 50
    python scripts/fetch_players.py --full
    python scripts/fetch_players.py --full --apply

``--limit`` and ``--full`` write a reviewable ``master-players.patched.json``.
Only ``--apply`` copies that validated result into the source file after making a
timestamped backup. Existing non-empty fields are never replaced.
"""

from __future__ import annotations

import argparse
import copy
import difflib
import json
import re
import shutil
import sys
import time
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable


BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
MASTER_PATH = DATA_DIR / "master-players.json"
PATCHED_PATH = DATA_DIR / "master-players.patched.json"
ERRORS_PATH = DATA_DIR / "patch-errors.json"
REPORT_PATH = Path(__file__).with_name("patch-report.txt")

# stats.nba.com rejects generic Python user agents surprisingly often.
HTTP_HEADERS = {
    # Keep these aligned with nba_api's stats headers. Passing a partial custom
    # headers dict replaces the client's working defaults and can cause the
    # NBA edge to leave requests hanging instead of returning a response.
    "Host": "stats.nba.com",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36",
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.5",
    "Accept-Encoding": "gzip, deflate, br",
    "Connection": "keep-alive",
    "Referer": "https://www.nba.com/",
    "Pragma": "no-cache",
    "Cache-Control": "no-cache",
    "Sec-Ch-Ua": '"Not:A-Brand";v="99", "Google Chrome";v="145", "Chromium";v="145"',
    "Sec-Ch-Ua-Mobile": "?0",
    "Sec-Fetch-Dest": "empty",
}
REQUEST_TIMEOUT_SECONDS = 25
REQUEST_DELAY_SECONDS = 0.75
MAX_RETRIES = 3
PROGRESS_EVERY = 25
EMPTY_VALUES = {None, "", "-", "—", "â€”"}
SUFFIXES = {"jr", "sr", "ii", "iii", "iv"}


def log(message: str) -> None:
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")


def is_empty(value: Any) -> bool:
    return value is None or (isinstance(value, str) and value.strip() in EMPTY_VALUES)


def normalise_name(value: Any, *, remove_suffix: bool = False) -> str:
    """Normalise accents, punctuation and whitespace for deterministic matching."""
    text = unicodedata.normalize("NFD", str(value or ""))
    text = "".join(char for char in text if unicodedata.category(char) != "Mn")
    text = re.sub(r"[^a-z0-9 ]", " ", text.lower())
    tokens = [token for token in text.split() if token]
    if remove_suffix and tokens and tokens[-1] in SUFFIXES:
        tokens.pop()
    return " ".join(tokens)


def read_players(path: Path = MASTER_PATH) -> list[dict[str, Any]]:
    with path.open("r", encoding="utf-8") as source:
        data = json.load(source)
    if not isinstance(data, list):
        raise ValueError(f"{path} must contain a JSON array")
    return data


def profile(player: dict[str, Any]) -> dict[str, Any]:
    result = player.setdefault("profile", {})
    if not isinstance(result, dict):
        player["profile"] = result = {}
    return result


def stats(player: dict[str, Any]) -> dict[str, Any]:
    result = profile(player).setdefault("stats", {})
    if not isinstance(result, dict):
        profile(player)["stats"] = result = {}
    return result


def media(player: dict[str, Any]) -> dict[str, Any]:
    result = player.setdefault("media", {})
    if not isinstance(result, dict):
        player["media"] = result = {}
    return result


def missing_fields(player: dict[str, Any]) -> list[str]:
    """Return fields this pipeline can populate without treating false as empty."""
    p = player.get("profile") if isinstance(player.get("profile"), dict) else {}
    s = p.get("stats") if isinstance(p.get("stats"), dict) else {}
    m = player.get("media") if isinstance(player.get("media"), dict) else {}
    missing: list[str] = []
    for field, value in {
        "media.headshot_url": m.get("headshot_url"),
        "profile.position": p.get("position"),
        "profile.height": p.get("height"),
        "profile.weight": p.get("weight"),
        "profile.country": p.get("country"),
        "profile.college": p.get("college"),
        "profile.draft": p.get("draft"),
        "profile.career_span": p.get("career_span"),
        "profile.stats.ppg": s.get("ppg"),
        "profile.stats.rpg": s.get("rpg"),
        "profile.stats.apg": s.get("apg"),
    }.items():
        if is_empty(value):
            missing.append(field)
    stints = player.get("career_stints")
    if isinstance(stints, list) and any(
        isinstance(stint, dict) and is_empty(stint.get("years")) for stint in stints
    ):
        missing.append("career_stints.years")
    # Numeric internal ids already are NBA PERSON_ID values.  Legacy ids need
    # the separate join key, otherwise every complete modern record appears
    # incomplete during a dry-run.
    if str(player.get("id", "")).startswith("legacy_") and not player.get("nba_person_id"):
        missing.append("nba_person_id")
    return missing


def player_needs_patch(player: dict[str, Any]) -> bool:
    return bool(missing_fields(player))


def field_counts(players: list[dict[str, Any]]) -> Counter[str]:
    return Counter(field for player in players for field in missing_fields(player))


def write_report(players: list[dict[str, Any]], *, static_summary: dict[str, int] | None = None) -> None:
    incomplete = [player for player in players if player_needs_patch(player)]
    legacy = [player for player in players if str(player.get("id", "")).startswith("legacy_")]
    counts = field_counts(players)
    lines = [
        "NBA player data patch dry-run",
        f"Generated (UTC): {datetime.now(timezone.utc).isoformat()}",
        f"Records: {len(players)}",
        f"Records with missing patchable data: {len(incomplete)}",
        f"Legacy ids: {len(legacy)}",
        "",
        "Missing fields:",
    ]
    lines.extend(f"- {field}: {count}" for field, count in sorted(counts.items()))
    lines.extend([
        "",
        "Estimated NBA API requests for a full patch:",
        f"- CommonPlayerInfo: up to {len(incomplete)}",
        f"- PlayerCareerStats: up to {len(incomplete)}",
        f"- Approximate minimum duration at {REQUEST_DELAY_SECONDS:.2f}s/request: "
        f"{(len(incomplete) * 2 * REQUEST_DELAY_SECONDS) / 60:.0f} minutes",
        "",
        "Notes:",
        "- Headshots are derived from the official NBA CDN once an NBA person id is known.",
        "- Ambiguous or unmatched names are written to server/data/patch-errors.json.",
        "- --full writes a review file only; add --apply to replace the source after validation.",
    ])
    if static_summary:
        lines.extend([
            "",
            "Static NBA player-list matching:",
            f"- Exact matches: {static_summary['exact']}",
            f"- Fuzzy matches: {static_summary['fuzzy']}",
            f"- Unmatched/ambiguous: {static_summary['unmatched']}",
        ])
    REPORT_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    log(f"Report written: {REPORT_PATH}")


def load_nba_modules() -> tuple[Any, Any, Any]:
    """Import lazily so a local dry-run works before installing requirements."""
    try:
        from nba_api.stats.endpoints import commonplayerinfo, playercareerstats
        from nba_api.stats.static import players as static_players
    except ImportError as error:
        raise RuntimeError(
            "nba_api is required for API patching. Install server/scripts/requirements.txt."
        ) from error
    return static_players, commonplayerinfo, playercareerstats


def build_static_index(static_players: Any) -> dict[str, list[dict[str, Any]]]:
    index: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for item in static_players.get_players():
        name = item.get("full_name", "")
        for key in {normalise_name(name), normalise_name(name, remove_suffix=True)}:
            if key:
                index[key].append(item)
    return index


def choose_candidate(candidates: list[dict[str, Any]]) -> int | None:
    """Only resolve an unambiguous name; guessing a wrong player corrupts data."""
    unique = {int(candidate["id"]) for candidate in candidates if candidate.get("id")}
    if len(unique) == 1:
        return unique.pop()
    return None


def resolve_person_id(
    player: dict[str, Any], index: dict[str, list[dict[str, Any]]], *, fuzzy: bool
) -> tuple[int | None, str]:
    stored = player.get("nba_person_id")
    if isinstance(stored, int) or (isinstance(stored, str) and stored.isdigit()):
        return int(stored), "stored"
    raw_id = player.get("id")
    if isinstance(raw_id, int) or (isinstance(raw_id, str) and raw_id.isdigit()):
        return int(raw_id), "source-id"

    names = [player.get("name"), player.get("display_name")]
    aliases = player.get("aliases")
    if isinstance(aliases, list):
        names.extend(aliases)
    for name in names:
        for key in (normalise_name(name), normalise_name(name, remove_suffix=True)):
            candidate_id = choose_candidate(index.get(key, []))
            if candidate_id is not None:
                return candidate_id, "exact"

    if not fuzzy:
        return None, "unmatched"
    key = normalise_name(player.get("name"), remove_suffix=True)
    if not key:
        return None, "unmatched"
    close = difflib.get_close_matches(key, list(index), n=2, cutoff=0.94)
    if len(close) == 1:
        candidate_id = choose_candidate(index[close[0]])
        if candidate_id is not None:
            return candidate_id, "fuzzy"
    return None, "unmatched"


def endpoint_data(make_request: Callable[[], Any]) -> dict[str, list[dict[str, Any]]] | None:
    """Create and read an NBA endpoint inside the retry boundary.

    nba_api sends its HTTP request during endpoint construction, so creating the
    endpoint before this function would let timeouts escape the retry handler.
    """
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            endpoint = make_request()
            return endpoint.get_normalized_dict()
        except Exception as error:  # Network and NBA transient errors are both retryable.
            if attempt == MAX_RETRIES:
                log(f"  API failed after {MAX_RETRIES} attempts: {error}")
                return None
            log(f"  API attempt {attempt}/{MAX_RETRIES} failed: {error}; retrying.")
            time.sleep(REQUEST_DELAY_SECONDS * attempt * 2)
    return None


def get_player_data(
    person_id: int, commonplayerinfo: Any, playercareerstats: Any
) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    common = endpoint_data(
        lambda: commonplayerinfo.CommonPlayerInfo(
            player_id=person_id, headers=HTTP_HEADERS, timeout=REQUEST_TIMEOUT_SECONDS
        )
    )
    time.sleep(REQUEST_DELAY_SECONDS)
    career = endpoint_data(
        lambda: playercareerstats.PlayerCareerStats(
            player_id=person_id,
            # CareerTotalsRegularSeason must contain totals because
            # career_averages below divides PTS/REB/AST by games played.
            # PerGame would already contain averages and produce values such
            # as 0.1 for an actual 15.8 PPG player after a second division.
            per_mode36="Totals",
            headers=HTTP_HEADERS,
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
    )
    time.sleep(REQUEST_DELAY_SECONDS)
    return common, career


def first_row(payload: dict[str, list[dict[str, Any]]] | None, key: str) -> dict[str, Any]:
    rows = payload.get(key, []) if payload else []
    return rows[0] if rows and isinstance(rows[0], dict) else {}


def draft_value(info: dict[str, Any]) -> str | None:
    year = info.get("DRAFT_YEAR")
    if is_empty(year) or str(year).upper() == "UNDRAFTED":
        return "Undrafted" if str(year).upper() == "UNDRAFTED" else None
    round_number = info.get("DRAFT_ROUND")
    pick = info.get("DRAFT_NUMBER")
    if is_empty(round_number) or is_empty(pick):
        return f"{year} Draft"
    return f"{year} Draft (Round {round_number}, Pick {pick})"


def career_averages(career: dict[str, list[dict[str, Any]]] | None) -> dict[str, float]:
    totals = first_row(career, "CareerTotalsRegularSeason")
    games = totals.get("GP") or 0
    if not games:
        return {}
    result: dict[str, float] = {}
    for output, source in (("ppg", "PTS"), ("rpg", "REB"), ("apg", "AST")):
        value = totals.get(source)
        if value is not None:
            result[output] = round(float(value) / float(games), 1)
    return result


def season_years(career: dict[str, list[dict[str, Any]]] | None) -> tuple[dict[str, str], str | None]:
    """Return team -> inclusive year range and a player career span."""
    team_years: dict[str, set[int]] = defaultdict(set)
    all_years: set[int] = set()
    for row in (career or {}).get("SeasonTotalsRegularSeason", []):
        if not isinstance(row, dict) or row.get("TEAM_ABBREVIATION") in {None, "TOT"}:
            continue
        match = re.match(r"^(\d{4})", str(row.get("SEASON_ID", "")))
        if not match:
            continue
        year = int(match.group(1))
        team = str(row["TEAM_ABBREVIATION"])
        team_years[team].add(year)
        all_years.add(year)

    def span(years: set[int]) -> str:
        ordered = sorted(years)
        return str(ordered[0]) if len(ordered) == 1 else f"{ordered[0]}-{ordered[-1] + 1}"

    return ({team: span(years) for team, years in team_years.items()}, span(all_years) if all_years else None)


def set_if_empty(target: dict[str, Any], key: str, value: Any) -> bool:
    if is_empty(target.get(key)) and not is_empty(value):
        target[key] = value
        return True
    return False


def patch_player(
    player: dict[str, Any], person_id: int, common: dict[str, Any] | None, career: dict[str, Any] | None
) -> list[str]:
    """Patch only blank values and report each field that changed."""
    changed: list[str] = []
    if str(player.get("id", "")).startswith("legacy_") and not player.get("nba_person_id"):
        player["nba_person_id"] = person_id
        changed.append("nba_person_id")
    if is_empty(media(player).get("headshot_url")):
        media(player)["headshot_url"] = (
            f"https://cdn.nba.com/headshots/nba/latest/260x190/{person_id}.png"
        )
        changed.append("media.headshot_url")

    info = first_row(common, "CommonPlayerInfo")
    p = profile(player)
    for output, source in (
        ("position", "POSITION"),
        ("height", "HEIGHT"),
        ("weight", "WEIGHT"),
        ("country", "COUNTRY"),
        ("college", "SCHOOL"),
    ):
        if set_if_empty(p, output, info.get(source)):
            changed.append(f"profile.{output}")
    if set_if_empty(p, "draft", draft_value(info)):
        changed.append("profile.draft")

    for output, value in career_averages(career).items():
        if set_if_empty(stats(player), output, value):
            changed.append(f"profile.stats.{output}")

    years_by_team, career_span = season_years(career)
    if set_if_empty(p, "career_span", career_span):
        changed.append("profile.career_span")
    stints = player.get("career_stints")
    if isinstance(stints, list):
        for stint in stints:
            if not isinstance(stint, dict) or not is_empty(stint.get("years")):
                continue
            years = years_by_team.get(str(stint.get("team", "")))
            if years:
                stint["years"] = years
                changed.append("career_stints.years")
    return changed


def validate_players(players: list[dict[str, Any]]) -> None:
    ids = [str(player.get("id", "")) for player in players]
    if any(not value for value in ids):
        raise ValueError("Patched output has a missing internal player id")
    if len(ids) != len(set(ids)):
        raise ValueError("Patched output has duplicate internal player ids")
    json.dumps(players, ensure_ascii=False)


def write_patched(players: list[dict[str, Any]], apply: bool) -> Path:
    validate_players(players)
    PATCHED_PATH.write_text(json.dumps(players, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    log(f"Review file written: {PATCHED_PATH}")
    if apply:
        timestamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        backup = DATA_DIR / f"master-players.json.{timestamp}.bak"
        shutil.copy2(MASTER_PATH, backup)
        shutil.copy2(PATCHED_PATH, MASTER_PATH)
        log(f"Source updated; backup written: {backup}")
    return PATCHED_PATH


def apply_review_file() -> int:
    """Apply an already-reviewed patch without repeating thousands of API calls."""
    if not PATCHED_PATH.exists():
        print(f"HATA: Review file not found: {PATCHED_PATH}", file=sys.stderr)
        return 2
    players = read_players(PATCHED_PATH)
    validate_players(players)
    timestamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    backup = DATA_DIR / f"master-players.json.{timestamp}.bak"
    shutil.copy2(MASTER_PATH, backup)
    shutil.copy2(PATCHED_PATH, MASTER_PATH)
    log(f"Reviewed patch applied; backup written: {backup}")
    return 0


def select_players(players: list[dict[str, Any]], args: argparse.Namespace) -> list[dict[str, Any]]:
    candidates = [player for player in players if player_needs_patch(player)]
    if args.fuzzy:
        if not ERRORS_PATH.exists():
            return []
        prior = json.loads(ERRORS_PATH.read_text(encoding="utf-8"))
        names = {normalise_name(item.get("name")) for item in prior if isinstance(item, dict)}
        candidates = [player for player in candidates if normalise_name(player.get("name")) in names]
    if args.limit is not None:
        return candidates[:args.limit]
    return candidates


def match_summary(players: list[dict[str, Any]], index: dict[str, list[dict[str, Any]]]) -> dict[str, int]:
    summary: Counter[str] = Counter()
    for player in players:
        _, status = resolve_person_id(player, index, fuzzy=True)
        summary["unmatched" if status == "unmatched" else status] += 1
    return {key: summary[key] for key in ("exact", "fuzzy", "unmatched")}


def run_patch(args: argparse.Namespace, players: list[dict[str, Any]]) -> int:
    try:
        static_players, commonplayerinfo, playercareerstats = load_nba_modules()
    except RuntimeError as error:
        print(f"HATA: {error}", file=sys.stderr)
        return 2

    candidates = select_players(players, args)
    index = build_static_index(static_players)
    log(f"Patching {len(candidates)} player record(s).")
    errors: list[dict[str, Any]] = []
    changed_players = 0
    changed_fields: Counter[str] = Counter()
    for number, player in enumerate(candidates, start=1):
        person_id, match_type = resolve_person_id(player, index, fuzzy=args.fuzzy)
        if person_id is None:
            errors.append({"id": player.get("id"), "name": player.get("name"), "reason": match_type})
            continue
        common, career = get_player_data(person_id, commonplayerinfo, playercareerstats)
        if common is None and career is None:
            errors.append({"id": player.get("id"), "name": player.get("name"), "reason": "nba_api_failed", "nba_person_id": person_id})
            continue
        changed = patch_player(player, person_id, common, career)
        if changed:
            changed_players += 1
            changed_fields.update(changed)
        if number % PROGRESS_EVERY == 0 or number == len(candidates):
            log(f"Progress: {number}/{len(candidates)}; changed {changed_players}; errors {len(errors)}")

    ERRORS_PATH.write_text(json.dumps(errors, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    write_patched(players, args.apply)
    log(f"Completed. Changed players: {changed_players}; unmatched/API errors: {len(errors)}")
    if changed_fields:
        log("Changed fields: " + ", ".join(f"{key}={value}" for key, value in sorted(changed_fields.items())))
    log(f"Errors written: {ERRORS_PATH}")
    return 0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--dry-run", action="store_true", help="analyse local data; make no API requests")
    action.add_argument("--limit", type=int, metavar="N", help="patch the first N incomplete records to a review file")
    action.add_argument("--full", action="store_true", help="patch all incomplete records to a review file")
    action.add_argument("--fuzzy", action="store_true", help="retry prior unmatched names using strict fuzzy matching")
    action.add_argument("--apply-review", action="store_true", help="apply an existing validated review file without API calls")
    parser.add_argument("--with-static", action="store_true", help="with --dry-run, test static NBA name matching")
    parser.add_argument("--apply", action="store_true", help="after validation, replace master data and create a timestamped backup")
    args = parser.parse_args()
    if args.limit is not None and args.limit < 1:
        parser.error("--limit must be at least 1")
    if args.apply and args.dry_run:
        parser.error("--apply cannot be used with --dry-run")
    return args


def main() -> int:
    args = parse_args()
    if args.apply_review:
        return apply_review_file()
    # A fuzzy retry is a second pass over the review output. Starting from the
    # original source here would discard the successful full-pass enrichments
    # when it writes master-players.patched.json again.
    input_path = PATCHED_PATH if args.fuzzy and PATCHED_PATH.exists() else MASTER_PATH
    players = read_players(input_path)
    if args.dry_run:
        summary = None
        if args.with_static:
            try:
                static_players, _, _ = load_nba_modules()
                summary = match_summary(
                    [player for player in players if player_needs_patch(player)],
                    build_static_index(static_players),
                )
            except RuntimeError as error:
                print(f"HATA: {error}", file=sys.stderr)
                return 2
        write_report(players, static_summary=summary)
        return 0
    return run_patch(args, copy.deepcopy(players))


if __name__ == "__main__":
    raise SystemExit(main())
