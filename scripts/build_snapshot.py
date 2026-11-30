"""Builds data/showtimes.json from listings transcribed from the cinemas' public pages.

Run: python3 scripts/build_snapshot.py
Anga Sky publishes a price per showtime. Century Cinemax shows times on each film's
booking page but prices only after you pick a seat, so Century entries carry no price
(the app shows an estimate marked ≈). Century's booking page shows one list of times
next to a date picker; we apply those times to every date in the picker.
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CAPTURED = "2026-11-30"

def hm(t):
    m = re.match(r"(\d{1,2}):(\d{2})\s*([ap]m)", t.strip().lower())
    h, mi, ap = int(m[1]), m[2], m[3]
    if ap == "pm" and h != 12: h += 12
    if ap == "am" and h == 12: h = 0
    return f"{h:02d}:{mi}"

shows = []
def add(hall, movie, date, time, fmt, price=None, url=None, screen=None, title=None):
    t = hm(time) if time else ""
    s = {"id": f"{hall}_{date}_{t.replace(':','') or 'tbc'}_{movie}_{fmt.lower()}" + (f"_{screen.split()[-1].lower()}" if screen else ""),
         "hallId": hall, "movieId": movie, "date": date, "time": t, "format": fmt}
    if price: s["priceKes"] = price
    if url: s["bookingUrl"] = url
    if screen: s["screen"] = screen
    if title: s["movieTitle"] = title
    shows.append(s)

# ---- Anga Sky, Panari (https://cinema.angacinemas.com/sky), prices per showtime ----
SKY = "https://cinema.angacinemas.com/sky"
HG, HX, FK, GS, VN = "hunger-games-sunrise-on-the-reaping", "hexed", "focker-in-law", "ghost-soldier", "violent-night-2"
fmt = {HG: "2D", HX: "3D", FK: "2D", GS: "2D", VN: "2D", "dune-part-three": "2D"}
anga = {
    "2026-11-30": [(HX, "06:00pm", 450), (FK, "08:00pm", 450), (HG, "06:30pm", 450), (HG, "10:00pm", 450), (GS, "09:20pm", 450)],
    "2026-12-01": [(HG, t, 550) for t in ("03:40pm", "06:30pm", "09:00pm")] + [(FK, "12:00pm", 550), (FK, "09:20pm", 550)]
                  + [(HX, t, 600) for t in ("01:00pm", "03:00pm", "05:20pm")] + [(GS, "02:00pm", 550), (GS, "07:20pm", 600)],
    "2026-12-02": [(HG, t, 550) for t in ("12:00pm", "06:20pm", "09:20pm")] + [(FK, "02:45pm", 550)]
                  + [(HX, t, 600) for t in ("01:00pm", "03:20pm", "05:20pm", "07:20pm")] + [(GS, "04:40pm", 550), (GS, "09:10pm", 550)],
    "2026-12-03": [(HG, t, 550) for t in ("03:40pm", "06:30pm", "09:00pm")] + [(FK, "12:00pm", 550), (FK, "09:20pm", 550)]
                  + [(HX, t, 600) for t in ("01:00pm", "03:00pm", "05:20pm")] + [(GS, "02:00pm", 550), (GS, "07:20pm", 550)],
    "2026-12-04": [(HG, "11:00am", 700), (HG, "05:40pm", 700), (GS, "11:00am", 750), (GS, "02:40pm", 750), (GS, "10:20pm", 700)]
                  + [(VN, t, 700) for t in ("01:45pm", "06:20pm", "08:20pm", "10:20pm")] + [(HX, "12:40pm", 750), (HX, "04:30pm", 750)]
                  + [(FK, "03:45pm", 700), (FK, "08:30pm", 700)],
    "2026-12-05": [(VN, t, 700) for t in ("11:00am", "01:00pm", "06:20pm", "08:20pm", "10:20pm")]
                  + [(HX, "11:00am", 700), (HX, "12:40pm", 750), (HX, "04:20pm", 750), (GS, "02:40pm", 700), (GS, "10:20pm", 700)]
                  + [(FK, "03:45pm", 700), (FK, "08:30pm", 700), (HG, "05:40pm", 700)],
    "2026-12-15": [("dune-part-three", "07:30pm", 900), ("dune-part-three", "10:10pm", 900)],
}
for date, rows in anga.items():
    for movie, t, price in rows:
        add("panari-screen-1", movie, date, t, fmt[movie], price, SKY, title="Violent Night 2" if movie == VN else None)

# ---- Century Cinemax (https://centurycinemax.co.ke/movie/show/{cinema}/{slug}) ----
C = "https://centurycinemax.co.ke/movie/show/"
WEEK = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"]
W3 = WEEK[1:]
AV = ["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]
# Garden City screens -> mapped halls: IMAX Cinema 5 -> IMAX; Cinema 1 -> large; Cinema 3/4 -> medium; Cinema 2 VIP -> small.
GC = {"IMAX Cinema 5": "garden-city-imax", "Cinema 1": "garden-city-hall-1", "Cinema 2 - VIP ATMOS": "garden-city-hall-3",
      "Cinema 3": "garden-city-hall-2", "Cinema 4": "garden-city-hall-2"}
century = [
    # cinema, hall, movie, slug, dates, times, screen, format
    ("garden", GC["IMAX Cinema 5"], HG, "the_hunger_games_sunrise_on_the_reaping_2d_imax", WEEK, ["7:00 PM", "10:00 PM"], "IMAX Cinema 5", "IMAX"),
    ("garden", GC["IMAX Cinema 5"], "dune-part-three", "dune_part_three_2d_imax", ["2026-12-15"], ["7:00 PM"], "IMAX Cinema 5", "IMAX"),
    ("garden", GC["Cinema 2 - VIP ATMOS"], "spider-man-brand-new-day", "spider_man_brand_new_day", WEEK, ["10:00 PM"], "Cinema 2 VIP ATMOS", "2D"),
    ("garden", GC["Cinema 3"], HX, "hexed_3d", WEEK, ["7:15 PM"], "Cinema 3", "3D"),
    ("garden", GC["Cinema 4"], GS, "ghost_soldier", WEEK, ["7:45 PM"], "Cinema 4", "2D"),
    ("garden", GC["Cinema 3"], GS, "ghost_soldier", WEEK, ["10:00 PM"], "Cinema 3", "2D"),
    ("garden", GC["Cinema 1"], FK, "focker_in_law", WEEK, ["5:30 PM", "7:45 PM", "10:00 PM"], "Cinema 1 ATMOS", "2D"),
    ("garden", GC["Cinema 4"], "the-cat-in-the-hat", "the_cat_in_the_hat", W3, ["11:30 AM", "1:30 PM", "3:30 PM", "5:25 PM"], "Cinema 4", "2D"),
    ("garden", GC["Cinema 1"], "avengers-doomsday", "avengers_doomsday_3d_atmos", AV, ["12:15 PM", "3:30 PM", "6:45 PM", "10:00 PM"], "Cinema 1 ATMOS", "3D"),
    ("junction", "junction-main-hall", HG, "the_hunger_games_sunrise_on_the_reaping", WEEK, ["7:00 PM", "10:00 PM"], "Screen 2", "2D"),
    ("junction", "junction-main-hall", HX, "hexed_3d", WEEK, ["7:15 PM"], "Screen 1", "3D"),
    ("junction", "junction-main-hall", "the-cat-in-the-hat", "the_cat_in_the_hat_3d", W3, ["11:00 AM", "1:00 PM", "3:00 PM"], "Screen 3", "3D"),
    ("junction", "junction-main-hall", "spider-man-brand-new-day", "spider_man_brand_new_day_3d", W3, ["5:00 PM"], "Screen 3", "3D"),
    ("sarit", "sarit-screen-1", HG, "the_hunger_games_sunrise_on_the_reaping", WEEK, ["7:00 PM", "10:00 PM"], "Screen 1", "2D"),
    ("sarit", "sarit-screen-1", HX, "hexed_3d", WEEK, ["7:00 PM"], "Screen 2", "3D"),
    ("sarit", "sarit-screen-1", "ramayana-rise-of-a-legend", "ramayana_rise_of_a_legend_hindi", WEEK, ["9:15 PM"], "Screen 2", "2D"),
    ("sarit", "sarit-screen-1", "dune-part-three", "dune_part_three", ["2026-12-17"], ["1:00 PM", "4:00 PM", "7:00 PM", "10:00 PM"], "Screen 3", "2D"),
    ("rivers", "two-rivers-main-hall", HG, "the_hunger_games_sunrise_on_the_reaping", WEEK, ["7:00 PM", "10:00 PM"], "Screen 3", "2D"),
    ("rivers", "two-rivers-main-hall", "avengers-doomsday", "avengers_doomsday_3d", AV, ["11:15 AM", "2:30 PM", "5:45 PM", "9:00 PM"], "Screen 4", "3D"),
    ("rivers", "two-rivers-main-hall", "avengers-doomsday", "avengers_doomsday_3d", AV, ["12:15 PM", "3:30 PM", "6:45 PM", "10:00 PM"], "Screen 3", "3D"),
]
for cinema, hall, movie, slug, dates, times, screen, f in century:
    for d in dates:
        for t in times:
            add(hall, movie, d, t, f, None, f"{C}{cinema}/{slug}", screen)

# ---- Nyali Cinemax, Mombasa (https://nyalicinemax.com/whatson): today's times only, no prices ----
# Only rows from the page's own text are used; Nyali runs 5 screens, all mapped to our one hall plan.
NY = "https://nyalicinemax.com/whatson"
nyali = {
    (FK, "2D"): ["12:00", "14:00", "16:30", "18:45", "19:00", "20:30", "21:00", "21:15"],
    (GS, "2D"): ["16:00", "18:30", "19:00", "21:15"],
    ("the-cat-in-the-hat", "2D"): ["09:45", "10:00", "10:30", "10:45", "14:00", "14:30", "16:15", "16:30", "16:45"],
    (HG, "2D"): ["10:30", "12:00", "14:00", "14:15", "14:30", "17:15", "18:00", "21:00"],
    (HX, "2D"): ["10:30", "12:00", "14:00", "14:30", "16:30", "16:45", "18:00", "18:45", "21:15"],
    (HX, "3D"): ["10:00", "12:15", "14:00", "14:30", "16:15", "18:30"],
    ("ramayana-rise-of-a-legend", "2D"): ["14:00", "18:45"],
    ("ramayana-rise-of-a-legend", "3D"): ["14:00", "17:00"],
}
for (movie, f), times in nyali.items():
    for t in times:
        h, m = map(int, t.split(":"))
        ap = "am" if h < 12 else "pm"
        add("nyali-main-hall", movie, "2026-11-30", f"{(h - 1) % 12 + 1}:{m:02d} {ap}", f, None, NY)

ids = [s["id"] for s in shows]
assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1][:5]
out = {
    "source": "snapshot",
    "capturedAt": CAPTURED,
    "notes": "Copied from the cinemas' public pages on 30 Nov 2026. Anga Sky: times and prices per showtime. Century Cinemax: times from each film's booking page (prices appear only inside their booking flow, so the app estimates them). Rebuild with scripts/build_snapshot.py.",
    "showtimes": sorted(shows, key=lambda s: (s["date"], s["time"], s["hallId"])),
}
(ROOT / "data" / "showtimes.json").write_text(json.dumps(out, indent=1) + "\n")
print(len(shows), "showtimes")
