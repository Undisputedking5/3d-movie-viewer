# Viti254: see your cinema seat before you book

Viti254 lets moviegoers in Kenya preview auditoriums in 2D and interactive 3D, check the view from any seat, find the best seats for a group, and then jump to the cinema's official site to book. It doesn't take payments: booking happens on the cinema's own website.

Seed halls:

| City | Venue | Hall | Format |
| --- | --- | --- | --- |
| Nairobi | Century Cinemax, Garden City Mall | IMAX Hall (approximate) | IMAX |
| Nairobi | Century Cinemax, Garden City Mall | Large Hall, 288 seats (real plan) | 2D |
| Nairobi | Century Cinemax, Garden City Mall | Medium Hall, 192 seats (real plan) | 2D |
| Nairobi | Century Cinemax, Garden City Mall | Small Hall, 108 seats (real plan) | 2D |
| Nairobi | Century Cinemax, The Junction Mall | Main Hall, 197 seats (real plan) | 2D |
| Nairobi | Century Cinemax, Two Rivers Mall | Main Hall, 308 seats, numbered right to left (real plan) | 2D |
| Nairobi | Anga Sky Cinema, Panari Sky Centre | Screen 1 (steep rake, couple sofas) | 3D |
| Nairobi | Century Cinemax, Sarit Centre | Screen 1, 288 seats (real plan, same as Garden City Large Hall) | 2D |
| Mombasa | Nyali Cinemax | Main Hall (VIP recliners) | 3D |

Kisumu and Eldoret show up in the city filter with an empty state until their halls are mapped.

> **What's real:** movies, trailers and showtimes come from the cinemas' public listings (snapshot of 30 Nov 2026, rebuilt by `scripts/build_snapshot.py`). Anga Sky ticket prices are real, per showtime. Nyali and Century prices are estimates, because Nyali publishes its prices only as an image and Century shows them only inside its booking flow. Century times come from each film's booking page, which shows one list of times next to a date picker; those times are applied to every date offered. Nyali lists today only.
>
> **What's simulated:** which seats are taken. The cinemas' live seat maps run on their ticketing systems: Nyali uses admit-one, whose robots.txt disallows automated access, and Century and Anga load seats in their booking widgets. Using real availability needs a data feed or API agreement with each cinema. The six Century Cinemax halls marked "real plan" follow Century's own seat maps (rows, seat numbers and aisles, built by `scripts/century_layouts.mjs`); the other halls are realistic approximations. Room dimensions (screen size, row spacing) are estimates everywhere.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

There's nothing to configure for development. A demo account (`demo@viti254.app` / `viti254demo`) is created automatically, and the login page has a button that fills it in.

For production:

```bash
cp .env.example .env.local   # set NEXTAUTH_SECRET (and NEXTAUTH_URL)
npm run build && npm start
```

## Features

- **Showtime browser** (`/`): filter by city, date, movie and format. Every filter lives in the URL.
- **Hall explorer** (`/[city]/show/[hall]`): shareable state such as
  `/nairobi/show/garden-city-imax?date=2026-12-17&time=21:15&movie=orbit-zero&n=2&pick=H:10,H:11&view=3d`
  - `n` is the party size (1 to 8), `pick` holds the selected seats, `view` is `2d` or `3d`, and `date`/`time`/`movie` choose the showtime.
  - **2D map** (SVG) shows the screen curve, aisles, Standard/VIP/Couple tiers, KES prices, availability states and an optional score heatmap.
  - **3D auditorium** (`components/Cinema3DViewer.tsx`) has a stepped stadium floor built from `rowRiseMeters`/`rowSpacingMeters`, instanced seats coloured by status, row labels, aisle step lights, wall sconces, and a proportional (curved for IMAX) screen showing an animated shader test frame. Lines from the chosen seat to the screen corners show its field of view.
  - **First-person seat camera**: click a seat in 2D or 3D and the camera lerps to that seat's eye point, looking at the screen centre. You can drag to look around (yaw and pitch are limited) and scroll to zoom. The HUD shows seat, tier and price, score out of 100, off-axis angle, neck tilt, distance and screen FOV.
  - **Pick Best Seats for Me** chooses the best contiguous block for the party size.
  - **Booking handoff** links to the cinema's official site and lists the seats to choose there.
- **Accounts** (NextAuth): sign-in is optional. Signed-in users can save seat picks (`/account`). Email/password works out of the box, and GitHub sign-in turns on when `GITHUB_ID`/`GITHUB_SECRET` are set.

## Seat scoring (`lib/seatScoring.ts`)

Every seat gets a score from 0 to 100, weighted as follows:

| Factor | Weight | Ideal |
| --- | --- | --- |
| Horizontal centring | 38% | within 8° of the screen axis. The score falls off after that, a little more gently for curved screens |
| Distance | 40% | 60–75% of the way back. Front rows are penalised hardest |
| Eye level | 22% | looking 0–6° up at the screen centre. Steeper neck tilt is penalised |

`findBestBlock(hall, n)` slides a window over the available seats in each row. Couple sofas count as two people. It prefers a block inside one section. A block that crosses an aisle has to beat that by 12 points per aisle. If no block exists, it falls back to the best scattered seats.

## Data

```
data/halls/*.json     hall layouts (generated by scripts/generate_seed.mjs)
data/movies.json      movie catalogue
data/showtimes.json   real listings copied from the cinemas' sites (snapshot, 29 Nov 2026)
data/showtimes.scraped.json   written by the scraper, used when present (git-ignored)
```

Hall schema (`lib/types.ts`): `id`, `venueId`, `city`, `name`, `hallName`, `format`, `bookingUrl`, `address`, `dimensions` (`screenWidthMeters`, `screenHeightMeters`, `screenCurvature` as arc in degrees, `screenBottomHeightMeters`, `distanceFirstRowMeters`, `rowSpacingMeters`, `seatWidthMeters`, `rowRiseMeters`), and `rows[]` (`label`, `tier`, `priceKes`, optional `seatWidthMeters`, `seats[]` with `number`, `status`, `xOffset` in metres from the centreline, and optional `span`).

Per-show availability is simulated deterministically from the showtime id, because live seat status lives on each cinema's system.

To change layouts, edit `scripts/generate_seed.mjs` and run `node scripts/generate_seed.mjs`.

### API

- `GET /api/showtimes?city=&date=&movie=&format=`
- `GET /api/halls?city=`
- `GET /api/halls/:id?show=&n=` returns the layout, per-seat scores and the best block
- `POST /api/register`, `GET|POST|DELETE /api/saved` (the saved routes need a signed-in user)

## Showtime scraper

```bash
pip install -r scripts/requirements.txt
python -m playwright install chromium
python scripts/scrape_showtimes.py --days 7
```

The scraper tries each cinema site, skips any that fail, and writes `data/showtimes.scraped.json`. When it can't scrape anything it leaves the existing data alone, so the app keeps using the snapshot in `data/showtimes.json`. The CSS selectors in `SOURCES` are starting points. Tune them against the live sites, which change often and render with JavaScript.

## Going to production

- `lib/userStore.ts` is a JSON-file store, there so the app runs with zero setup. Swap it for Prisma + Postgres (or a Django API) before deploying to a serverless host, where the disk is read-only or temporary. The module is small and has a narrow interface.
- Set `NEXTAUTH_SECRET` and `NEXTAUTH_URL`.
