// Builds Century Cinemax hall files from their real seat plans (transcribed from the
// booking site's seat maps, Nov 2026). Sarit Centre and the Garden City large hall
// share the same three-block plan. Run: node scripts/century_layouts.mjs
//
// Each row lists runs of seats as [firstColumn, seatCount]. Columns are seat-width slots
// on the map, left to right as you face the screen; a jump in columns is an aisle.
// `rtl` means seat 1 is on the right (Two Rivers numbers right to left).
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "halls");
const r3 = (v) => Math.round(v * 1000) / 1000;

function build({ rows, seatWidth, rtl = false, price }) {
  const cols = rows.flatMap((r) => r.runs.flatMap(([c, n]) => [c, c + n - 1]));
  const mid = (Math.min(...cols) + Math.max(...cols)) / 2;
  return rows.map((r) => {
    const count = r.runs.reduce((a, [, n]) => a + n, 0);
    const seats = [];
    let prevEnd = null;
    let k = 0;
    for (const [start, n] of r.runs) {
      if (prevEnd != null && start > prevEnd + 1) {
        seats.push({ number: null, status: "aisle_gap", xOffset: r3((((prevEnd + start) / 2) - mid) * seatWidth) });
      }
      for (let i = 0; i < n; i++) {
        k++;
        seats.push({ number: rtl ? count - k + 1 : k, status: "available", xOffset: r3((start + i - mid) * seatWidth) });
      }
      prevEnd = start + n - 1;
    }
    return { label: r.label, tier: "Standard", priceKes: price(r.label), seats };
  });
}

const same = (labels, runs) => labels.split("").map((label) => ({ label, runs }));

const halls = [
  {
    id: "garden-city-hall-1",
    venueId: "century-cinemax-garden-city",
    city: "nairobi",
    name: "Century Cinemax — Garden City Mall",
    hallName: "Large Hall",
    format: "2D",
    bookingUrl: "https://centurycinemax.co.ke/",
    address: "Garden City Mall, Thika Road, Nairobi",
    dimensions: { screenWidthMeters: 16, screenHeightMeters: 6.8, screenCurvature: 0, screenBottomHeightMeters: 1.2, distanceFirstRowMeters: 5.5, rowSpacingMeters: 1.1, seatWidthMeters: 0.58, rowRiseMeters: 0.4 },
    layout: {
      seatWidth: 0.58,
      price: () => 800,
      rows: [
        { label: "A", runs: [[3, 5], [10, 7], [22, 7]] },
        ...same("BCDEF", [[2, 6], [10, 8], [20, 9]]),
        ...same("GHJKL", [[0, 8], [10, 8], [20, 9]]),
        { label: "M", runs: [[0, 29]] },
      ],
    },
  },
  {
    id: "sarit-screen-1",
    venueId: "century-cinemax-sarit",
    city: "nairobi",
    name: "Century Cinemax — Sarit Centre",
    hallName: "Screen 1",
    format: "2D",
    bookingUrl: "https://centurycinemax.co.ke/",
    address: "Sarit Centre, Westlands, Nairobi",
    dimensions: { screenWidthMeters: 16, screenHeightMeters: 6.8, screenCurvature: 0, screenBottomHeightMeters: 1.2, distanceFirstRowMeters: 5.5, rowSpacingMeters: 1.1, seatWidthMeters: 0.58, rowRiseMeters: 0.4 },
    layout: {
      seatWidth: 0.58,
      price: () => 700,
      rows: [
        { label: "A", runs: [[3, 5], [10, 7], [22, 7]] },
        ...same("BCDEF", [[2, 6], [10, 8], [20, 9]]),
        ...same("GHJKL", [[0, 8], [10, 8], [20, 9]]),
        { label: "M", runs: [[0, 29]] },
      ],
    },
  },
  {
    id: "garden-city-hall-2",
    venueId: "century-cinemax-garden-city",
    city: "nairobi",
    name: "Century Cinemax — Garden City Mall",
    hallName: "Medium Hall",
    format: "2D",
    bookingUrl: "https://centurycinemax.co.ke/",
    address: "Garden City Mall, Thika Road, Nairobi",
    dimensions: { screenWidthMeters: 13, screenHeightMeters: 5.6, screenCurvature: 0, screenBottomHeightMeters: 1.1, distanceFirstRowMeters: 4.6, rowSpacingMeters: 1.05, seatWidthMeters: 0.55, rowRiseMeters: 0.35 },
    layout: {
      seatWidth: 0.55,
      price: () => 800,
      rows: [
        ...same("ABCDEFGH", [[0, 15]]),
        ...same("IJK", [[0, 15], [17, 2]]),
        { label: "L", runs: [[-2, 21]] },
      ],
    },
  },
  {
    id: "garden-city-hall-3",
    venueId: "century-cinemax-garden-city",
    city: "nairobi",
    name: "Century Cinemax — Garden City Mall",
    hallName: "Small Hall",
    format: "2D",
    bookingUrl: "https://centurycinemax.co.ke/",
    address: "Garden City Mall, Thika Road, Nairobi",
    dimensions: { screenWidthMeters: 9, screenHeightMeters: 3.9, screenCurvature: 0, screenBottomHeightMeters: 1, distanceFirstRowMeters: 3.8, rowSpacingMeters: 1.05, seatWidthMeters: 0.56, rowRiseMeters: 0.32 },
    layout: {
      seatWidth: 0.56,
      price: () => 700,
      rows: [
        ...same("ABCDE", [[0, 5], [7, 5]]),
        ...same("FGH", [[-2, 7], [7, 7]]),
        { label: "J", runs: [[-2, 16]] },
      ],
    },
  },
  {
    id: "junction-main-hall",
    venueId: "century-cinemax-junction",
    city: "nairobi",
    name: "Century Cinemax — The Junction Mall",
    hallName: "Main Hall",
    format: "2D",
    bookingUrl: "https://centurycinemax.co.ke/",
    address: "The Junction Mall, Ngong Road, Nairobi",
    dimensions: { screenWidthMeters: 11, screenHeightMeters: 4.7, screenCurvature: 0, screenBottomHeightMeters: 1.1, distanceFirstRowMeters: 4.2, rowSpacingMeters: 1.0, seatWidthMeters: 0.55, rowRiseMeters: 0.3 },
    layout: {
      seatWidth: 0.55,
      price: () => 700,
      rows: [
        ...same("ABCDE", [[0, 17]]),
        { label: "F", runs: [[0, 12]] },
        ...same("GHJKLM", [[0, 14]]),
        { label: "N", runs: [[0, 16]] },
      ],
    },
  },
  {
    id: "two-rivers-main-hall",
    venueId: "century-cinemax-two-rivers",
    city: "nairobi",
    name: "Century Cinemax — Two Rivers Mall",
    hallName: "Main Hall",
    format: "2D",
    bookingUrl: "https://centurycinemax.co.ke/",
    address: "Two Rivers Mall, Limuru Road, Nairobi",
    dimensions: { screenWidthMeters: 17, screenHeightMeters: 7.2, screenCurvature: 0, screenBottomHeightMeters: 1.2, distanceFirstRowMeters: 5.2, rowSpacingMeters: 1.08, seatWidthMeters: 0.56, rowRiseMeters: 0.38 },
    layout: {
      seatWidth: 0.56,
      rtl: true,
      price: () => 800,
      rows: [
        { label: "A", runs: [[7, 18]] },
        ...same("BC", [[5, 24]]),
        { label: "D", runs: [[7, 20]] },
        ...same("EFGH", [[5, 24]]),
        ...same("IJK", [[0, 4], [5, 24], [30, 4]]),
        { label: "L", runs: [[2, 30]] },
      ],
    },
  },
];

for (const { layout, ...hall } of halls) {
  const rows = build(layout);
  writeFileSync(join(outDir, `${hall.id}.json`), JSON.stringify({ ...hall, rows }, null, 2) + "\n");
  const seats = rows.reduce((a, r) => a + r.seats.filter((s) => s.number != null).length, 0);
  console.log(`${hall.id}: ${rows.length} rows, ${seats} seats`);
}
