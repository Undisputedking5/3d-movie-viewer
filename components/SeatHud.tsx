import { Armchair, Gauge, MoveHorizontal, MoveVertical, Ruler, ScanEye } from "lucide-react";
import type { SeatMetrics } from "@/lib/seatScoring";
import { viewLabel } from "@/lib/showPlan";
import { formatKes } from "@/lib/cities";
import type { Row, Seat } from "@/lib/types";

export function scoreColor(score: number) {
  if (score >= 85) return "text-emerald-300";
  if (score >= 65) return "text-lime-300";
  if (score >= 45) return "text-amber-300";
  return "text-rose-300";
}

export default function SeatHud({
  metrics,
  row,
  seat,
  price,
  estimated,
  compact,
}: {
  metrics: SeatMetrics;
  row: Row;
  seat: Seat;
  price: number;
  estimated?: boolean;
  compact?: boolean;
}) {
  const booked = seat.status === "booked";
  const items = [
    { icon: MoveHorizontal, label: "Off-axis", value: `${metrics.horizontalAngle.toFixed(1)}°` },
    {
      icon: MoveVertical,
      label: "Neck tilt",
      value: `${metrics.verticalTilt >= 0 ? "↑" : "↓"} ${Math.abs(metrics.verticalTilt).toFixed(1)}°`,
    },
    { icon: Ruler, label: "Distance", value: `${metrics.distance.toFixed(1)} m` },
    { icon: ScanEye, label: "Screen FOV", value: `${metrics.screenFov.toFixed(0)}°` },
  ];
  return (
    <div
      className={`pointer-events-none rounded-2xl border border-white/10 bg-ink-950/80 text-zinc-200 shadow-2xl shadow-black/50 backdrop-blur-xl ${
        compact ? "p-3 text-xs" : "p-4 text-sm"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <Armchair size={compact ? 16 : 18} className={booked ? "text-zinc-500" : "text-amber-300"} />
          <div>
            <div className="text-base font-bold leading-none">
              {row.label}
              {seat.number}
            </div>
            <div className="mt-0.5 whitespace-nowrap text-[11px] text-zinc-400">
              {row.tier}
              {row.tier === "Couple" ? " sofa" : ""} · {estimated ? "≈ " : ""}
              {formatKes(price)}
              {booked && <span className="ml-1 text-rose-300">· booked</span>}
            </div>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Gauge size={16} className="text-zinc-400" />
          <span className={`text-xl font-extrabold tabular-nums ${scoreColor(metrics.score)}`}>{metrics.score}</span>
          <span className="text-[11px] text-zinc-500">/100</span>
          <span className="ml-1 hidden whitespace-nowrap rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold sm:inline">{viewLabel(metrics.score)}</span>
        </div>
      </div>
      <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5">
        {items.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center gap-1.5">
            <Icon size={13} className="shrink-0 text-zinc-500" />
            <dt className="text-zinc-400">{label}</dt>
            <dd className="ml-auto font-mono tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
