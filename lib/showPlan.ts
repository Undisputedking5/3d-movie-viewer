import type { Hall, Row } from "./types";
import { findBestBlock, type BlockResult, type SeatMetrics } from "./seatScoring";
import { seatId } from "./geometry";

/** Ticket price for a row: a published show price applies to standard seats; VIP and couple seats scale from it. */
export function seatPrice(row: Row, published?: number) {
  if (!published) return row.priceKes;
  return row.tier === "Couple" ? published * 2 : row.tier === "VIP" ? Math.round(published * 1.5) : published;
}

export function viewLabel(score: number) {
  if (score >= 85) return "Excellent view";
  if (score >= 72) return "Great view";
  if (score >= 58) return "Good view";
  if (score >= 42) return "Okay view";
  return "Poor view";
}

export interface SeatPrefs {
  n: number;
  /** Only seats within ~12° of the screen's centre line. */
  centreOnly?: boolean;
  /** Skip rows where the screen overflows your view. */
  notTooClose?: boolean;
}

export const seatAllowed = (m: SeatMetrics, p: SeatPrefs) =>
  !(p.centreOnly && m.horizontalAngle > 12) && !(p.notTooClose && (m.screenFov > 80 || m.depthFraction < 0.25));

export interface ShowPlan {
  best: BlockResult | null;
  free: number;
  total: number;
  cheapestFree: number | null;
}

export function planShow(hall: Hall, scores: Map<string, SeatMetrics>, prefs: SeatPrefs, published?: number): ShowPlan {
  let free = 0;
  let total = 0;
  let cheapestFree: number | null = null;
  const filtered: Hall = {
    ...hall,
    rows: hall.rows.map((row) => ({
      ...row,
      seats: row.seats.map((s) => {
        if (s.number == null) return s;
        const span = s.span ?? 1;
        total += span;
        if (s.status !== "available") return s;
        free += span;
        const p = seatPrice(row, published);
        cheapestFree = cheapestFree == null ? p : Math.min(cheapestFree, p);
        const m = scores.get(seatId(row.label, s.number));
        return m && seatAllowed(m, prefs) ? s : { ...s, status: "booked" as const };
      }),
    })),
  };
  return { best: findBestBlock(filtered, prefs.n, scores), free, total, cheapestFree };
}
