import Link from "next/link";
import { ArrowRight, Box, Sparkles } from "lucide-react";
import FilterBar from "@/components/FilterBar";
import { cityName, isCity, todayInNairobi } from "@/lib/cities";
import { datesWithShowtimes, findShowtimes, getHall, hallsInCity, movieOf, MOVIES, SNAPSHOT } from "@/lib/data";
import { formatKes } from "@/lib/cities";
import TrailerButton from "@/components/TrailerButton";
import type { Showtime } from "@/lib/types";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Home({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const today = todayInNairobi();
  const cityParam = one(sp.city) ?? "nairobi";
  const city = isCity(cityParam) ? cityParam : "nairobi";
  const dateParam = one(sp.date);
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;
  const movie = one(sp.movie) ?? "all";
  const format = one(sp.format) ?? "All";

  const { showtimes, source } = findShowtimes({ city, date, movie, format });
  const byHall = new Map<string, Showtime[]>();
  for (const s of showtimes) byHall.set(s.hallId, [...(byHall.get(s.hallId) ?? []), s]);
  const cityHalls = hallsInCity(city);
  const nowHm = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
  const isPast = (s: Showtime) => s.date === today && s.time < nowHm;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <section className="mb-6">
        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-300">
          <Sparkles size={12} /> Sit in the seat before you pay for it
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Find the best seats in Kenyan cinemas
        </h1>
        <p className="mt-2 max-w-2xl text-slate-400">
          Pick a showtime, preview the view from any seat in 3D, let us find the best seats for your group, then book on
          the cinema&apos;s own site.
        </p>
      </section>

      <FilterBar filters={{ city, date, movie, format }} movies={MOVIES} today={today} availableDates={datesWithShowtimes(city)} />

      <div className="mt-2 text-right text-[11px] text-slate-500">
        {source === "snapshot"
          ? `Listings copied from the cinemas' websites on ${SNAPSHOT.capturedAt}. Always confirm on the cinema's site.`
          : "Showtimes from the latest scrape"}
      </div>

      {cityHalls.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-white/10 p-10 text-center">
          <Box className="mx-auto mb-3 text-slate-500" />
          <h2 className="font-medium">No seat maps for {cityName(city)} yet</h2>
          <p className="mt-1 text-sm text-slate-400">
            We&apos;re mapping auditoriums in {cityName(city)} next. Meanwhile, explore Nairobi and Mombasa halls.
          </p>
        </div>
      ) : byHall.size === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-white/10 p-10 text-center text-slate-400">
          No listings for this date with these filters. Cinemas publish their schedule about a week ahead; dates with
          listings are highlighted in the calendar above.
        </div>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {[...byHall.entries()].map(([hallId, shows]) => {
            const hall = getHall(hallId)!;
            const byMovie = new Map<string, Showtime[]>();
            for (const s of shows) byMovie.set(s.movieId, [...(byMovie.get(s.movieId) ?? []), s]);
            return (
              <article key={hallId} className="rounded-2xl border border-white/10 bg-ink-900/70 p-4">
                <header className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{hall.name}</h2>
                    <p className="text-sm text-slate-400">
                      {hall.hallName} · {hall.address}
                    </p>
                  </div>
                  <span className="rounded-md bg-white/5 px-2 py-0.5 text-xs font-medium text-amber-300">
                    {hall.format}
                  </span>
                </header>
                <div className="space-y-3">
                  {[...byMovie.entries()].map(([movieId, ms]) => {
                    const m = movieOf(ms[0]);
                    return (
                      <div key={movieId} className="flex gap-3">
                        <TrailerButton movie={m} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">
                            {m.title}{" "}
                            <span className="text-xs font-normal text-slate-500">
                              {m.rating}
                              {m.runtimeMin ? ` · ${m.runtimeMin} min` : ""}
                              {m.language ? ` · ${m.language}` : ""}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {ms.map((s) =>
                              s.time ? (
                                <Link
                                  key={s.id}
                                  href={`/${hall.city}/show/${hall.id}?date=${s.date}&time=${s.time}&movie=${s.movieId}&n=2&view=3d`}
                                  title={isPast(s) ? "This showtime has started" : undefined}
                                  className={`rounded-lg border border-white/10 bg-ink-800 px-2.5 py-1 text-sm tabular-nums hover:border-cyan-400/60 hover:text-cyan-300 ${isPast(s) ? "opacity-40 line-through" : ""}`}
                                >
                                  {s.time}
                                  <span className="ml-1 text-[10px] text-slate-500">{s.format}</span>
                                  {s.priceKes ? <span className="ml-1 text-[10px] text-amber-300/80">{formatKes(s.priceKes)}</span> : null}
                                </Link>
                              ) : (
                                <Link
                                  key={s.id}
                                  href={`/${hall.city}/show/${hall.id}?date=${s.date}&movie=${s.movieId}&n=2&view=3d`}
                                  className="rounded-lg border border-dashed border-white/15 px-2.5 py-1 text-xs text-slate-300 hover:border-cyan-400/60 hover:text-cyan-300"
                                  title="This cinema shows times only in its booking page"
                                >
                                  {s.format} · showing today · times on cinema site
                                </Link>
                              ),
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <Link
                  href={`/${hall.city}/show/${hall.id}?date=${date}&n=2&view=3d`}
                  className="mt-4 inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300"
                >
                  Explore this hall in 3D <ArrowRight size={12} />
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
