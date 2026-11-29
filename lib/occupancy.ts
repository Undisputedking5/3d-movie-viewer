import type { Hall } from "./types";

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Real availability lives on the cinema's own system. Until a live feed exists we
 * simulate per-show occupancy deterministically, so every showtime has its own
 * (stable) pattern of booked seats.
 */
export function hallForShow(hall: Hall, showKey?: string): Hall {
  if (!showKey) return hall;
  let s = hash(`${hall.id}|${showKey}`);
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const evening = /_(1[7-9]|2\d)\d\d_/.test(showKey) ? 0.12 : 0;
  return {
    ...hall,
    rows: hall.rows.map((row, i) => {
      const density = 0.1 + evening + 0.3 * Math.sin((Math.PI * (i + 0.5)) / hall.rows.length);
      return {
        ...row,
        seats: row.seats.map((seat) =>
          seat.status === "aisle_gap" ? seat : { ...seat, status: rand() < density ? "booked" : "available" },
        ),
      };
    }),
  };
}
