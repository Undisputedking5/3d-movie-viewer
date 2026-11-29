import type { Hall } from "./types";
import { findSeat, rowSeatWidth, screenCentreY, seatId, seatPose } from "./geometry";

const deg = (rad: number) => (rad * 180) / Math.PI;

export interface SeatMetrics {
  id: string;
  score: number;
  /** Off-axis angle between the seat and the screen centre, degrees (0 = dead centre). */
  horizontalAngle: number;
  /** Neck tilt to look at the screen centre, degrees (positive = looking up). */
  verticalTilt: number;
  /** Straight-line distance from eye to screen centre, metres. */
  distance: number;
  /** Horizontal field of view the screen fills, degrees. */
  screenFov: number;
  /** 0 = front row, 1 = back row. */
  depthFraction: number;
  parts: { centering: number; distance: number; eyeLevel: number };
}

const gauss = (x: number, width: number) => Math.exp(-((x / width) ** 2));

/** Horizontal centring: free up to 8°, then falls off. Curved screens forgive a little off-axis. */
export function centeringScore(angle: number, curvatureDeg: number) {
  const eff = angle * (curvatureDeg > 0 ? 0.85 : 1);
  return eff <= 8 ? 1 : gauss(eff - 8, 16);
}

/** Distance: sweet spot is 60–75% of the way back; the front rows are punished hardest. */
export function distanceScore(f: number) {
  if (f >= 0.6 && f <= 0.75) return 1;
  return f < 0.6 ? gauss(0.6 - f, 0.35) : gauss(f - 0.75, 0.35);
}

/** Eye level: looking 0–6° up at the centre is comfortable; more up = neck strain, looking down is milder. */
export function eyeLevelScore(tilt: number) {
  if (tilt >= -4 && tilt <= 6) return 1;
  return tilt > 6 ? gauss(tilt - 6, 14) : gauss(-4 - tilt, 10);
}

export const WEIGHTS = { centering: 0.38, distance: 0.4, eyeLevel: 0.22 };

export function scoreHall(hall: Hall): Map<string, SeatMetrics> {
  const d = hall.dimensions;
  const cy = screenCentreY(hall);
  const zFirst = d.distanceFirstRowMeters;
  const zLast = zFirst + (hall.rows.length - 1) * d.rowSpacingMeters;
  const out = new Map<string, SeatMetrics>();

  hall.rows.forEach((row, i) => {
    for (const seat of row.seats) {
      if (seat.number == null) continue;
      const p = seatPose(hall, i, seat);
      const horizontalAngle = deg(Math.atan2(Math.abs(p.x), p.z));
      const verticalTilt = deg(Math.atan2(cy - p.eyeY, p.z));
      const distance = Math.hypot(p.x, cy - p.eyeY, p.z);
      const screenFov = deg(2 * Math.atan(d.screenWidthMeters / 2 / p.z));
      const depthFraction = zLast === zFirst ? 0.65 : (p.z - zFirst) / (zLast - zFirst);
      const parts = {
        centering: centeringScore(horizontalAngle, d.screenCurvature),
        distance: distanceScore(depthFraction),
        eyeLevel: eyeLevelScore(verticalTilt),
      };
      const score = Math.round(
        100 * (WEIGHTS.centering * parts.centering + WEIGHTS.distance * parts.distance + WEIGHTS.eyeLevel * parts.eyeLevel),
      );
      const id = seatId(row.label, seat.number);
      out.set(id, { id, score, horizontalAngle, verticalTilt, distance, screenFov, depthFraction, parts });
    }
  });
  return out;
}

export interface BlockResult {
  seats: string[];
  score: number;
  /** "together": one block within a section; "across-aisle": same row but spans an aisle; "split": no block of n exists. */
  kind: "together" | "across-aisle" | "split";
}

/** Score points a block loses per aisle it straddles: worth it only when the seats are clearly better. */
export const ACROSS_AISLE_PENALTY = 12;

/**
 * Finds the best set of available seats for a party of `n` (1–8).
 * Couple sofas hold two people. Blocks inside one section are preferred; a block that
 * straddles an aisle must beat them by ACROSS_AISLE_PENALTY points per aisle. If no
 * block exists at all, the best scattered seats are returned.
 */
export function findBestBlock(hall: Hall, n: number, scores = scoreHall(hall)): BlockResult | null {
  n = Math.max(1, Math.min(8, Math.round(n)));
  let best: BlockResult | null = null;
  let bestValue = -Infinity;

  const consider = (ids: string[], spans: number[], penalty: number, kind: BlockResult["kind"]) => {
    const cap = spans.reduce((a, b) => a + b, 0);
    const avg = ids.reduce((a, id, k) => a + scores.get(id)!.score * spans[k], 0) / cap;
    const wasted = cap - n; // e.g. a single person taking a whole couple sofa
    const value = avg - penalty - wasted * 4;
    if (value > bestValue) {
      bestValue = value;
      best = { seats: ids, score: Math.round(avg), kind };
    }
  };

  for (const crossAisle of [false, true]) {
    for (const row of hall.rows) {
      const runs: { id: string; span: number; gap: boolean }[][] = [[]];
      for (const s of row.seats) {
        if (s.status === "aisle_gap") {
          if (crossAisle) runs[runs.length - 1].push({ id: "", span: 0, gap: true });
          else runs.push([]);
          continue;
        }
        if (s.status !== "available" || s.number == null) {
          runs.push([]);
          continue;
        }
        runs[runs.length - 1].push({ id: seatId(row.label, s.number), span: s.span ?? 1, gap: false });
      }
      for (const run of runs) {
        for (let start = 0; start < run.length; start++) {
          if (run[start].gap) continue;
          const ids: string[] = [];
          const spans: number[] = [];
          let gaps = 0;
          for (let k = start; k < run.length; k++) {
            if (run[k].gap) {
              gaps++;
              continue;
            }
            ids.push(run[k].id);
            spans.push(run[k].span);
            const cap = spans.reduce((a, b) => a + b, 0);
            if (cap >= n) {
              if (cap - spans[spans.length - 1] < n && (!crossAisle || gaps > 0)) {
                consider([...ids], [...spans], crossAisle ? ACROSS_AISLE_PENALTY * gaps : 0, crossAisle ? "across-aisle" : "together");
              }
              break;
            }
          }
        }
      }
    }
  }
  if (best) return best;

  // No block anywhere: take the best individual seats.
  const singles = [...scores.values()]
    .filter((m) => findSeat(hall, m.id)?.seat.status === "available")
    .sort((a, b) => b.score - a.score);
  const picked: string[] = [];
  let cap = 0;
  for (const m of singles) {
    if (cap >= n) break;
    picked.push(m.id);
    cap += findSeat(hall, m.id)!.seat.span ?? 1;
  }
  if (cap < n) return null;
  return {
    seats: picked,
    score: Math.round(picked.reduce((a, id) => a + scores.get(id)!.score, 0) / picked.length),
    kind: "split",
  };
}

/** Width in metres of a seat, used by the 3D viewer and 2D map. */
export const seatWidthFor = rowSeatWidth;
