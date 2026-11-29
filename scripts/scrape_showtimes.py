#!/usr/bin/env python3
"""
Scrape Kenyan cinema showtimes into data/showtimes.scraped.json.

    pip install -r scripts/requirements.txt
    python -m playwright install chromium   # only needed for --engine playwright
    python scripts/scrape_showtimes.py --days 7

How it fits the app
-------------------
* The Next.js app reads data/showtimes.scraped.json if it exists and has
  "source": "scraped" with at least one showtime. Otherwise it falls back to the
  weekly template in data/schedule.json, so the site always works.
* Each cinema has an entry in SOURCES with the page to load and CSS selectors.
  Cinema websites change often and some render with JavaScript, so the selectors
  below are starting points: open the page in a browser, inspect a showtime card,
  and adjust them. When a source fails, the script logs why and keeps going.
* --fallback seed writes the seed schedule expanded to real dates, tagged
  "source": "seed" (the app ignores it, but it is handy for checking the format).

Output format (one entry per screening)::

    {"id": "...", "hallId": "garden-city-imax", "movieId": "orbit-zero",
     "date": "2026-12-17", "time": "21:15", "format": "IMAX"}
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = DATA / "showtimes.scraped.json"
USER_AGENT = "Viti254-showtime-bot/0.1 (+seat preview tool)"


@dataclass
class Source:
    name: str
    url: str
    # hall ids in data/halls/*.json this cinema's screenings map to, keyed by a
    # case-insensitive substring of the screen name on the cinema's site
    halls: dict[str, str]
    card: str = ".movie, .film, .showtime-card, article"
    title: str = "h2, h3, .title, .movie-title"
    time: str = ".time, .showtime, time, button"
    screen: str = ".screen, .hall, .venue"
    needs_js: bool = True
    notes: str = ""
    default_hall: str | None = None


SOURCES: list[Source] = [
    Source(
        name="Century Cinemax",
        url="https://centurycinemax.co.ke/",
        halls={"imax": "garden-city-imax", "sarit": "sarit-screen-1"},
        notes="Showtimes are per location; site is JS-rendered.",
    ),
    Source(
        name="Anga Cinemas (Panari Sky Centre)",
        url="https://www.angacinemas.com/",
        halls={"panari": "panari-screen-1"},
        default_hall="panari-screen-1",
        notes="Verify the official URL; Anga also posts weekly line-ups on social media.",
    ),
    Source(
        name="Nyali Cinemax",
        url="https://nyalicinemax.com/",
        halls={"": "nyali-main-hall"},
        default_hall="nyali-main-hall",
    ),
]

TIME_RE = re.compile(r"\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*(am|pm)?\b", re.I)


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def norm_time(raw: str) -> str | None:
    m = TIME_RE.search(raw)
    if not m:
        return None
    h, mnt, ap = int(m.group(1)), int(m.group(2)), (m.group(3) or "").lower()
    if ap == "pm" and h < 12:
        h += 12
    if ap == "am" and h == 12:
        h = 0
    return f"{h:02d}:{mnt:02d}"


def guess_format(text: str, hall_id: str) -> str:
    t = text.upper()
    if "IMAX" in t or "imax" in hall_id:
        return "IMAX"
    if "3D" in t:
        return "3D"
    if "VIP" in t:
        return "VIP"
    return "2D"


def fetch_html(src: Source, engine: str, timeout: int) -> str:
    if engine == "playwright" or (engine == "auto" and src.needs_js):
        try:
            from playwright.sync_api import sync_playwright  # type: ignore
        except ImportError:
            if engine == "playwright":
                raise
        else:
            with sync_playwright() as p:
                browser = p.chromium.launch()
                page = browser.new_page(user_agent=USER_AGENT)
                page.goto(src.url, timeout=timeout * 1000, wait_until="networkidle")
                html = page.content()
                browser.close()
                return html
    import requests  # type: ignore

    r = requests.get(src.url, headers={"User-Agent": USER_AGENT}, timeout=timeout)
    r.raise_for_status()
    return r.text


def parse(src: Source, html: str, on_date: str, known_movies: dict[str, str]) -> list[dict]:
    from bs4 import BeautifulSoup  # type: ignore

    soup = BeautifulSoup(html, "html.parser")
    out: list[dict] = []
    for card in soup.select(src.card):
        title_el = card.select_one(src.title)
        if not title_el:
            continue
        title = title_el.get_text(" ", strip=True)
        if not title or len(title) > 120:
            continue
        screen_text = " ".join(e.get_text(" ", strip=True) for e in card.select(src.screen)).lower()
        hall_id = next((h for key, h in src.halls.items() if key and key in screen_text), src.default_hall)
        if not hall_id:
            continue
        movie_id = known_movies.get(title.lower(), slugify(title))
        for t in card.select(src.time):
            hm = norm_time(t.get_text(" ", strip=True))
            if not hm:
                continue
            out.append(
                {
                    "id": f"{hall_id}_{on_date}_{hm.replace(':', '')}",
                    "hallId": hall_id,
                    "movieId": movie_id,
                    "movieTitle": title,
                    "date": on_date,
                    "time": hm,
                    "format": guess_format(card.get_text(" ", strip=True), hall_id),
                }
            )
    # de-duplicate
    seen, uniq = set(), []
    for s in out:
        if s["id"] not in seen:
            seen.add(s["id"])
            uniq.append(s)
    return uniq


def seed_fallback(start: date, days: int) -> list[dict]:
    schedule = json.loads((DATA / "schedule.json").read_text())
    out = []
    for i in range(days):
        d = start + timedelta(days=i)
        js_day = (d.weekday() + 1) % 7  # Python Mon=0 → JS Sun=0
        for slot in schedule["slots"]:
            if "days" in slot and js_day not in slot["days"]:
                continue
            for t in slot["times"]:
                out.append(
                    {
                        "id": f"{slot['hallId']}_{d.isoformat()}_{t.replace(':', '')}",
                        "hallId": slot["hallId"],
                        "movieId": slot["movieId"],
                        "date": d.isoformat(),
                        "time": t,
                        "format": slot["format"],
                    }
                )
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--engine", choices=["auto", "playwright", "requests"], default="auto")
    ap.add_argument("--timeout", type=int, default=30)
    ap.add_argument("--fallback", choices=["none", "seed"], default="none",
                    help="what to write when nothing could be scraped")
    ap.add_argument("--out", type=Path, default=OUT)
    args = ap.parse_args()

    today = datetime.now().date()
    movies = {m["title"].lower(): m["id"] for m in json.loads((DATA / "movies.json").read_text())}
    scraped: list[dict] = []
    for src in SOURCES:
        try:
            html = fetch_html(src, args.engine, args.timeout)
            # Most cinema sites show "today" by default; per-day pages need a
            # source-specific URL pattern, add it here once known.
            rows = parse(src, html, today.isoformat(), movies)
            print(f"[ok] {src.name}: {len(rows)} showtimes", file=sys.stderr)
            scraped.extend(rows)
        except Exception as e:  # noqa: BLE001 - keep going on any source failure
            print(f"[skip] {src.name}: {type(e).__name__}: {e}", file=sys.stderr)

    if scraped:
        payload = {"source": "scraped", "generatedAt": datetime.now().isoformat(timespec="seconds"), "showtimes": scraped}
    elif args.fallback == "seed":
        print("[fallback] nothing scraped; writing seed schedule (the app will keep using its built-in seed)", file=sys.stderr)
        payload = {"source": "seed", "generatedAt": datetime.now().isoformat(timespec="seconds"),
                   "showtimes": seed_fallback(today, args.days)}
    else:
        print("[fallback] nothing scraped; leaving existing data untouched. The app uses data/schedule.json.", file=sys.stderr)
        return 0

    args.out.write_text(json.dumps(payload, indent=2) + "\n")
    print(f"wrote {len(payload['showtimes'])} showtimes to {args.out}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
