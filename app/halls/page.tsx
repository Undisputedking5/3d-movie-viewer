export const dynamic = "force-dynamic";

import Link from "next/link";
import { cityName } from "@/lib/cities";
import { HALLS } from "@/lib/data";
import { todayInNairobi } from "@/lib/cities";

export const metadata = { title: "Seat maps — Viti254" };

export default function HallsPage() {
  const date = todayInNairobi();
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Seat maps</h1>
      <p className="mt-1 text-slate-400">Every auditorium we&apos;ve mapped so far.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {HALLS.map((h) => {
          const seats = h.rows.reduce((a, r) => a + r.seats.filter((s) => s.number != null).length, 0);
          return (
            <Link
              key={h.id}
              href={`/${h.city}/show/${h.id}?date=${date}&n=2&view=3d`}
              className="group rounded-2xl border border-white/10 bg-ink-900/70 p-4 transition hover:border-cyan-400/50"
            >
              <div className="text-xs uppercase tracking-wider text-slate-500">{cityName(h.city)}</div>
              <div className="mt-1 font-medium group-hover:text-cyan-300">{h.name}</div>
              <div className="text-sm text-slate-400">{h.hallName}</div>
              <div className="mt-3 flex gap-2 text-xs">
                <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-amber-300">{h.format}</span>
                <span className="rounded bg-white/5 px-1.5 py-0.5 text-slate-300">{seats} seats</span>
                <span className="rounded bg-white/5 px-1.5 py-0.5 text-slate-300">{h.rows.length} rows</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
