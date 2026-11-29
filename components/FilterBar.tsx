"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CalendarDays, Film, Loader2, MapPin, MonitorPlay } from "lucide-react";
import { CITIES } from "@/lib/cities";
import type { Movie } from "@/lib/types";

export interface Filters {
  city: string;
  date: string;
  movie: string;
  format: string;
}

const FORMATS = ["All", "IMAX", "3D", "2D"];

function nextDays(from: string, count: number) {
  const base = new Date(`${from}T12:00:00+03:00`);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(base.getTime() + i * 86400000);
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(d);
    const label =
      i === 0
        ? "Today"
        : i === 1
          ? "Tomorrow"
          : new Intl.DateTimeFormat("en-KE", { weekday: "short", day: "numeric", timeZone: "Africa/Nairobi" }).format(d);
    return { iso, label };
  });
}

export default function FilterBar({
  filters,
  movies,
  today,
  availableDates,
}: {
  filters: Filters;
  movies: Movie[];
  today: string;
  availableDates: string[];
}) {
  const has = new Set(availableDates);
  const router = useRouter();
  const [pending, start] = useTransition();

  const update = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    const p = new URLSearchParams();
    p.set("city", next.city);
    p.set("date", next.date);
    if (next.movie !== "all") p.set("movie", next.movie);
    if (next.format !== "All") p.set("format", next.format);
    start(() => router.push(`/?${p.toString()}`, { scroll: false }));
  };

  const select =
    "h-10 rounded-lg border border-white/10 bg-ink-800 px-3 text-sm text-slate-100 outline-none focus:border-cyan-400/60";

  return (
    <div className="rounded-2xl border border-white/10 bg-ink-900/80 p-3 shadow-xl shadow-black/30">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-xl bg-ink-800 p-1" role="tablist" aria-label="City">
          <MapPin size={16} className="ml-2 text-cyan-400" />
          {CITIES.map((c) => (
            <button
              key={c.slug}
              role="tab"
              aria-selected={filters.city === c.slug}
              onClick={() => update({ city: c.slug })}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                filters.city === c.slug ? "bg-cyan-400 text-ink-950 font-medium" : "text-slate-300 hover:bg-white/5"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2">
          <CalendarDays size={16} className="text-slate-400" />
          <input
            type="date"
            value={filters.date}
            min={today}
            onChange={(e) => e.target.value && update({ date: e.target.value })}
            className={select}
            aria-label="Date"
          />
        </label>

        <label className="flex items-center gap-2">
          <Film size={16} className="text-slate-400" />
          <select value={filters.movie} onChange={(e) => update({ movie: e.target.value })} className={select} aria-label="Movie">
            <option value="all">All movies</option>
            {movies.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2">
          <MonitorPlay size={16} className="text-slate-400" />
          <select value={filters.format} onChange={(e) => update({ format: e.target.value })} className={select} aria-label="Format">
            {FORMATS.map((f) => (
              <option key={f} value={f}>
                {f === "All" ? "All formats" : f}
              </option>
            ))}
          </select>
        </label>
        {pending && <Loader2 size={18} className="animate-spin text-cyan-400" />}
      </div>

      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
        {nextDays(today, 21).map((d) => (
          <button
            key={d.iso}
            onClick={() => update({ date: d.iso })}
            title={has.has(d.iso) ? "Listings available" : "No listings published yet"}
            className={`relative shrink-0 rounded-full border px-3 py-1 text-xs transition ${
              filters.date === d.iso
                ? "border-amber-400 bg-amber-400/15 text-amber-300"
                : has.has(d.iso)
                  ? "border-white/15 text-slate-200 hover:border-white/40"
                  : "border-white/5 text-slate-600 hover:text-slate-400"
            }`}
          >
            {d.label}
            {has.has(d.iso) && <span className="absolute -top-0.5 right-1 h-1.5 w-1.5 rounded-full bg-emerald-400" />}
          </button>
        ))}
      </div>
    </div>
  );
}
