import type { Hall, Row, Seat } from "./types";

/** Typical seated eye height above the floor, metres. */
export const EYE_HEIGHT = 1.15;

export interface SeatPose {
  x: number;
  floorY: number;
  eyeY: number;
  /** Distance from the screen plane along the hall axis (the screen sits at z = 0). */
  z: number;
}

export function seatPose(hall: Hall, rowIndex: number, seat: Seat): SeatPose {
  const d = hall.dimensions;
  const floorY = rowIndex * d.rowRiseMeters;
  return {
    x: seat.xOffset,
    floorY,
    eyeY: floorY + EYE_HEIGHT,
    z: d.distanceFirstRowMeters + rowIndex * d.rowSpacingMeters,
  };
}

export const screenCentreY = (hall: Hall) =>
  hall.dimensions.screenBottomHeightMeters + hall.dimensions.screenHeightMeters / 2;

export const rowSeatWidth = (hall: Hall, row: Row) => row.seatWidthMeters ?? hall.dimensions.seatWidthMeters;

export const seatId = (row: string, number: number) => `${row}:${number}`;

export function parsePick(pick: string | null | undefined): string[] {
  if (!pick) return [];
  return [...new Set(pick.split(",").map((s) => s.trim().toUpperCase()).filter((s) => /^[A-Z]+:\d+$/.test(s)))];
}

/** Half-width of the widest row, metres (used for walls and 2D scaling). */
export function hallHalfWidth(hall: Hall) {
  let m = hall.dimensions.screenWidthMeters / 2;
  for (const row of hall.rows) {
    const w = rowSeatWidth(hall, row);
    for (const s of row.seats) m = Math.max(m, Math.abs(s.xOffset) + ((s.span ?? 1) * w) / 2);
  }
  return m;
}

export function findSeat(hall: Hall, id: string): { row: Row; rowIndex: number; seat: Seat } | null {
  const [label, num] = id.split(":");
  const rowIndex = hall.rows.findIndex((r) => r.label === label);
  if (rowIndex < 0) return null;
  const seat = hall.rows[rowIndex].seats.find((s) => s.number === Number(num));
  return seat ? { row: hall.rows[rowIndex], rowIndex, seat } : null;
}
