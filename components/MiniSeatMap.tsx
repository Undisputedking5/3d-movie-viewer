import type { Hall } from "@/lib/types";
import { hallHalfWidth, rowSeatWidth, seatId } from "@/lib/geometry";

/** A small dot thumbnail of a hall: free seats light, sold seats dark, highlighted seats green. */
export default function MiniSeatMap({
  hall,
  highlight,
  className = "",
}: {
  hall: Hall;
  highlight?: Set<string>;
  className?: string;
}) {
  const half = hallHalfWidth(hall);
  const W = 200;
  const k = (W - 8) / (half * 2);
  const rowH = 7;
  const top = 12;
  const H = top + hall.rows.length * rowH + 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} aria-hidden>
      <path d={`M ${W * 0.2} 5 Q ${W / 2} 1 ${W * 0.8} 5`} stroke="#71717a" strokeWidth={1.5} fill="none" strokeLinecap="round" />
      {hall.rows.map((row, ri) => {
        const w = rowSeatWidth(hall, row);
        return row.seats.map((s) => {
          if (s.number == null) return null;
          const id = seatId(row.label, s.number);
          const sw = Math.max(2, (s.span ?? 1) * w * k - 1.6);
          const x = W / 2 + s.xOffset * k - sw / 2;
          const on = highlight?.has(id);
          return (
            <rect
              key={id}
              x={x}
              y={top + ri * rowH}
              width={sw}
              height={rowH - 2.2}
              rx={1.4}
              fill={on ? "#10b981" : s.status === "booked" ? "#27272a" : "#71717a"}
            />
          );
        });
      })}
    </svg>
  );
}
