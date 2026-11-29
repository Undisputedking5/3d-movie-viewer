"use client";
import { memo, useMemo } from "react";
import type { Hall } from "@/lib/types";
import type { SeatMetrics } from "@/lib/seatScoring";
import { hallHalfWidth, rowSeatWidth, seatId } from "@/lib/geometry";
import { formatKes } from "@/lib/cities";

const PX = 34; // pixels per metre
const ROW_H = 30;
const SEAT_H = 22;

/** Red → amber → emerald for the score heatmap. */
export function heat(score: number) {
  const t = Math.max(0, Math.min(1, (score - 25) / 75));
  const hue = 0 + t * 150;
  return `hsl(${hue} 70% ${38 + t * 8}%)`;
}

interface Props {
  hall: Hall;
  scores: Map<string, SeatMetrics>;
  picked: Set<string>;
  recommended: Set<string>;
  focus: string | null;
  heatmap: boolean;
  onSeatClick: (id: string) => void;
  priceOf?: (row: Hall["rows"][number]) => number;
}

function SeatMap2D({ hall, scores, picked, recommended, focus, heatmap, onSeatClick, priceOf }: Props) {
  const d = hall.dimensions;
  const layout = useMemo(() => {
    const half = hallHalfWidth(hall);
    const margin = 36;
    const width = half * 2 * PX + margin * 2;
    const screenY = 26;
    const firstRowY = screenY + 70;
    const cx = width / 2;
    const rowYs = hall.rows.map((_, i) => firstRowY + i * ROW_H * (d.rowSpacingMeters / 1.05));
    const height = rowYs[rowYs.length - 1] + ROW_H + 10;
    return { half, margin, width, height, cx, screenY, rowYs };
  }, [hall, d.rowSpacingMeters]);

  const { width, height, cx, screenY, rowYs } = layout;
  const sw = d.screenWidthMeters * PX;
  // Curve depth on the plan: curved screens bow towards the audience.
  const bow = d.screenCurvature > 0 ? 6 + d.screenCurvature * 0.6 : 4;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full select-none"
      role="grid"
      aria-label={`${hall.name} ${hall.hallName} seat map`}
    >
      <defs>
        <linearGradient id="screenGlow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fef3c7" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fef3c7" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={`M ${cx - sw / 2} ${screenY} Q ${cx} ${screenY + bow * 2} ${cx + sw / 2} ${screenY} L ${cx + sw / 2 + 20} ${screenY + 60} Q ${cx} ${screenY + 60 + bow} ${cx - sw / 2 - 20} ${screenY + 60} Z`}
        fill="url(#screenGlow)"
      />
      <path
        d={`M ${cx - sw / 2} ${screenY} Q ${cx} ${screenY + bow * 2} ${cx + sw / 2} ${screenY}`}
        stroke="#fafafa"
        strokeWidth={4}
        strokeLinecap="round"
        fill="none"
      />
      <text x={cx} y={screenY - 9} textAnchor="middle" fontSize={10} letterSpacing={4} fill="#a1a1aa">
        {d.screenCurvature > 0 ? "CURVED " : ""}SCREEN · {d.screenWidthMeters}m
      </text>

      {hall.rows.map((row, i) => {
        const y = rowYs[i];
        const w = rowSeatWidth(hall, row);
        const real = row.seats.filter((s) => s.number != null);
        const minX = Math.min(...real.map((s) => s.xOffset - ((s.span ?? 1) * w) / 2));
        const maxX = Math.max(...real.map((s) => s.xOffset + ((s.span ?? 1) * w) / 2));
        return (
          <g key={row.label} role="row">
            <text x={cx + minX * PX - 10} y={y + SEAT_H / 2 + 4} textAnchor="end" fontSize={11} fill="#71717a" fontWeight={600}>
              {row.label}
            </text>
            <text x={cx + maxX * PX + 10} y={y + SEAT_H / 2 + 4} fontSize={11} fill="#71717a" fontWeight={600}>
              {row.label}
            </text>
            {row.seats.map((s, k) => {
              if (s.number == null) return null;
              const id = seatId(row.label, s.number);
              const m = scores.get(id);
              const sx = cx + (s.xOffset - ((s.span ?? 1) * w) / 2) * PX + 1.5;
              const width = (s.span ?? 1) * w * PX - 3;
              const isPicked = picked.has(id);
              const isRec = recommended.has(id);
              const booked = s.status === "booked";
              const fill = booked
                ? "#232327"
                : isPicked
                  ? "#10b981"
                  : isRec
                    ? "#f59e0b"
                    : heatmap && m
                      ? heat(m.score)
                      : "#a3343d";
              const stroke =
                id === focus ? "#ffffff" : row.tier === "VIP" ? "#fde68a" : row.tier === "Couple" ? "#f9a8d4" : "transparent";
              return (
                <g
                  key={k}
                  role="gridcell"
                  aria-label={`Seat ${id}, ${row.tier}, ${booked ? "booked" : "available"}`}
                  aria-selected={isPicked}
                  className="cursor-pointer"
                  onClick={() => onSeatClick(id)}
                >
                  <title>
                    {`${id} · ${row.tier} · ${formatKes(priceOf ? priceOf(row) : row.priceKes)}${m ? ` · score ${m.score}/100` : ""}${booked ? " · booked" : ""}`}
                  </title>
                  <rect
                    x={sx}
                    y={y}
                    width={width}
                    height={SEAT_H}
                    rx={row.tier === "Standard" ? 4 : 8}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={id === focus ? 2.5 : 1.5}
                    opacity={booked ? 0.85 : 1}
                    className="transition-[fill] duration-200 hover:brightness-125"
                  />
                  <rect x={sx + 2} y={y + SEAT_H - 5} width={width - 4} height={3} rx={1.5} fill="#000" opacity={0.22} />
                  {width >= 15 && (
                    <text
                      x={sx + width / 2}
                      y={y + SEAT_H / 2 + 3}
                      textAnchor="middle"
                      fontSize={8.5}
                      fill={booked ? "#52525b" : isPicked || isRec ? "#09090b" : "#fde2e2"}
                      fontWeight={600}
                      pointerEvents="none"
                    >
                      {s.number}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

export default memo(SeatMap2D);
