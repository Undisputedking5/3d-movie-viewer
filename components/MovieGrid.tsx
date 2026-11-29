"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { MovieSummary } from "@/lib/listings";
import { formatKes } from "@/lib/cities";
import Poster from "./Poster";

export default function MovieGrid({ movies, city, date }: { movies: MovieSummary[]; city: string; date: string }) {
  const [q, setQ] = useState("");
  const [chip, setChip] = useState("All");
  const languages = useMemo(() => [...new Set(movies.map((m) => m.language))].sort(), [movies]);
  const genres = useMemo(() => [...new Set(movies.flatMap((m) => m.movie.genres))].sort(), [movies]);

  const shown = movies.filter((m) => {
    if (q && !m.movie.title.toLowerCase().includes(q.trim().toLowerCase())) return false;
    if (chip === "All") return true;
    return m.language === chip || m.movie.genres.includes(chip);
  });

  const chipBtn = (c: string) => (
    <button key={c} onClick={() => setChip(c)} className={`pill ${chip === c ? "pill-on" : "hover:bg-ink-800"}`}>
      {c}
    </button>
  );

  return (
    <>
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="no-scrollbar -mx-5 flex flex-1 items-center gap-2 overflow-x-auto px-5 lg:mx-0 lg:px-0">
          {chipBtn("All")}
          {languages.length > 1 && languages.map(chipBtn)}
          <span className="mx-1 h-6 w-px shrink-0 bg-white/10" />
          {genres.map(chipBtn)}
        </div>
        <label className="pill h-12 w-full shrink-0 gap-3 px-4 lg:w-80">
          <Search size={18} className="text-zinc-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search movies"
            className="w-full bg-transparent text-[15px] outline-none placeholder:text-zinc-500"
          />
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 text-center text-zinc-500">No movies match that.</p>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((m) => (
            <Link key={m.movie.id} href={`/movie/${m.movie.id}?city=${city}&date=${date}`} className="group">
              <div className="relative overflow-hidden rounded-[1.4rem] ring-1 ring-white/[0.07]">
                <Poster movie={m.movie} className="aspect-[3/4] transition duration-500 group-hover:scale-[1.04]" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-ink-950">
                  {m.movie.rating}
                </span>
                <div className="absolute inset-x-0 bottom-0 p-3.5">
                  <div className="flex flex-wrap gap-1">
                    {m.formats.map((f) => (
                      <span key={f} className="rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-zinc-200 backdrop-blur">
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <h3 className="mt-3 truncate text-[15px] font-semibold group-hover:text-brand">{m.movie.title}</h3>
              <p className="mt-0.5 text-[13px] text-zinc-400">
                {m.shows} {m.shows === 1 ? "show" : "shows"} · from {m.fromEstimated ? "≈" : ""}
                {formatKes(m.fromPrice)}
              </p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
