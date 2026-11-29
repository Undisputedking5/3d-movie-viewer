// Generates data/halls/*.json. Run: node scripts/generate_seed.mjs
// Layouts are realistic approximations for demo purposes, not official seat plans.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "data", "halls");
mkdirSync(outDir, { recursive: true });

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (v) => Math.round(v * 1000) / 1000;

/**
 * blocks: seat counts per block, left to right. Aisles sit between blocks.
 * span: chair width in seat widths (2 for couple sofas).
 */
function buildRow({ label, tier, priceKes, blocks, seatWidth, rowSeatWidth, aisle = 1.1, span = 1, stagger = 0, rand, density }) {
  const w = seatWidth * span;
  const total = blocks.reduce((a, n) => a + n * w, 0) + aisle * (blocks.length - 1);
  let x = -total / 2 + stagger;
  let num = 1;
  const seats = [];
  blocks.forEach((count, bi) => {
    for (let i = 0; i < count; i++) {
      const centre = x + w / 2;
      const booked = rand() < density;
      seats.push({ number: num++, status: booked ? "booked" : "available", xOffset: r2(centre), ...(span !== 1 ? { span } : {}) });
      x += w;
    }
    if (bi < blocks.length - 1) {
      seats.push({ number: null, status: "aisle_gap", xOffset: r2(x + aisle / 2) });
      x += aisle;
    }
  });
  return { label, tier, priceKes, ...(rowSeatWidth ? { seatWidthMeters: rowSeatWidth } : {}), seats };
}

const letters = "ABCDEFGHIJKLMNOP".split("");

function hall(def) {
  const rand = rng(def.seed);
  const rows = def.rows.map((r, i) =>
    buildRow({
      label: letters[i],
      seatWidth: def.dimensions.seatWidthMeters,
      stagger: i % 2 ? def.dimensions.seatWidthMeters / 4 : 0,
      rand,
      // busier towards the middle-back of the house
      density: def.baseDensity + 0.25 * Math.sin((Math.PI * i) / def.rows.length),
      ...r,
      rowSeatWidth: r.seatWidth,
    }),
  );
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { seed, baseDensity, ...rest } = def;
  return { ...rest, rows };
}

const halls = [
  hall({
    id: "garden-city-imax",
    venueId: "century-cinemax-garden-city",
    city: "nairobi",
    name: "Century Cinemax — Garden City Mall",
    hallName: "IMAX Hall",
    format: "IMAX",
    bookingUrl: "https://centurycinemax.co.ke/",
    address: "Garden City Mall, Thika Road, Nairobi",
    seed: 1701,
    baseDensity: 0.12,
    dimensions: {
      screenWidthMeters: 20,
      screenHeightMeters: 11,
      screenCurvature: 22,
      screenBottomHeightMeters: 1.0,
      distanceFirstRowMeters: 5.5,
      rowSpacingMeters: 1.1,
      seatWidthMeters: 0.58,
      rowRiseMeters: 0.4,
    },
    rows: [
      ...Array.from({ length: 2 }, () => ({ tier: "Standard", priceKes: 1000, blocks: [4, 12, 4] })),
      ...Array.from({ length: 10 }, () => ({ tier: "Standard", priceKes: 1300, blocks: [5, 14, 5] })),
      ...Array.from({ length: 2 }, () => ({ tier: "VIP", priceKes: 1900, blocks: [3, 10, 3], seatWidth: 0.76 })),
    ],
  }),
  hall({
    id: "panari-screen-1",
    venueId: "anga-sky-panari",
    city: "nairobi",
    name: "Anga Sky Cinema — Panari Sky Centre",
    hallName: "Screen 1",
    format: "3D",
    bookingUrl: "https://cinema.angacinemas.com/sky",
    address: "Panari Sky Centre, Mombasa Road, Nairobi",
    seed: 2202,
    baseDensity: 0.1,
    dimensions: {
      screenWidthMeters: 12,
      screenHeightMeters: 5.4,
      screenCurvature: 0,
      screenBottomHeightMeters: 1.1,
      distanceFirstRowMeters: 4.2,
      rowSpacingMeters: 1.05,
      seatWidthMeters: 0.56,
      rowRiseMeters: 0.45,
    },
    rows: [
      ...Array.from({ length: 8 }, () => ({ tier: "Standard", priceKes: 800, blocks: [4, 10, 4] })),
      ...Array.from({ length: 2 }, () => ({ tier: "Couple", priceKes: 1700, blocks: [2, 5, 2], span: 2 })),
    ],
  }),
  hall({
    id: "sarit-screen-1",
    venueId: "century-cinemax-sarit",
    city: "nairobi",
    name: "Century Cinemax — Sarit Centre",
    hallName: "Screen 1",
    format: "2D",
    bookingUrl: "https://centurycinemax.co.ke/",
    address: "Sarit Centre, Westlands, Nairobi",
    seed: 3303,
    baseDensity: 0.15,
    dimensions: {
      screenWidthMeters: 13,
      screenHeightMeters: 5.5,
      screenCurvature: 0,
      screenBottomHeightMeters: 1.2,
      distanceFirstRowMeters: 4.6,
      rowSpacingMeters: 1.0,
      seatWidthMeters: 0.55,
      rowRiseMeters: 0.3,
    },
    rows: [
      ...Array.from({ length: 11 }, (_, i) => ({ tier: "Standard", priceKes: 700, blocks: i < 2 ? [12] : [3, 12, 3] })),
      { tier: "VIP", priceKes: 1000, blocks: [2, 10, 2], seatWidth: 0.7 },
    ],
  }),
  hall({
    id: "nyali-main-hall",
    venueId: "nyali-cinemax",
    city: "mombasa",
    name: "Nyali Cinemax",
    hallName: "Main Hall",
    format: "3D",
    bookingUrl: "https://nyalicinemax.com/",
    address: "Nyali Centre, Links Road, Mombasa",
    seed: 4404,
    baseDensity: 0.08,
    dimensions: {
      screenWidthMeters: 14,
      screenHeightMeters: 6,
      screenCurvature: 0,
      screenBottomHeightMeters: 1.1,
      distanceFirstRowMeters: 5,
      rowSpacingMeters: 1.05,
      seatWidthMeters: 0.56,
      rowRiseMeters: 0.35,
    },
    rows: [
      ...Array.from({ length: 11 }, (_, i) => ({ tier: "Standard", priceKes: 750, blocks: i < 1 ? [3, 10, 3] : [4, 12, 4] })),
      ...Array.from({ length: 2 }, () => ({ tier: "VIP", priceKes: 1200, blocks: [3, 8, 3], seatWidth: 0.78 })),
    ],
  }),
];

for (const h of halls) {
  writeFileSync(join(outDir, `${h.id}.json`), JSON.stringify(h, null, 2) + "\n");
  console.log("wrote", h.id, h.rows.reduce((a, r) => a + r.seats.filter((s) => s.number).length, 0), "seats");
}
