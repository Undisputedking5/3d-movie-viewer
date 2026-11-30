import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import DateCards from "@/components/DateCards";
import Poster from "@/components/Poster";
import ShowFinder, { type ShowItem } from "@/components/ShowFinder";
import TrailerButton from "@/components/TrailerButton";
import { cityName, formatKes, isCity, todayInNairobi } from "@/lib/cities";
import { findShowtimes, getHall, getMovie, hallForShow, movieOf } from "@/lib/data";
import { datesForMovie, dayStrip, longDate, ticketPrice, venueParts } from "@/lib/listings";
import { scoreHall } from "@/lib/seatScoring";
import { planShow } from "@/lib/showPlan";
import type { Hall } from "@/lib/types";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ params }: PageProps<"/movie/[id]">) {
  const { id } = await params;
  const m = getMovie(id);
  return { title: m ? `${m.title}: showtimes & best seats — Viti254` : "Movie — Viti254" };
}

export default async function MoviePage({ params, searchParams }: PageProps<"/movie/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const today = todayInNairobi();
  const c = one(sp.city) ?? "nairobi";
  const city = isCity(c) ? c : "nairobi";
  const dates = datesForMovie(city, id).filter((d) => d >= today);
  const d = one(sp.date);
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today ? d : (dates[0] ?? today);

  const showtimes = findShowtimes({ city, date, movie: id }).showtimes;
  const movie = getMovie(id) ?? (showtimes[0] ? movieOf(showtimes[0]) : null);
  if (!movie) notFound();

  const halls: Record<string, Hall> = {};
  const items: ShowItem[] = showtimes.map((s) => {
    const hall = getHall(s.hallId)!;
    halls[hall.id] = hall;
    const { brand, place } = venueParts(hall);
    const tp = ticketPrice(s, hall);
    return {
      id: s.id,
      hallId: hall.id,
      city: hall.city,
      brand,
      place,
      hallName: s.screen ?? hall.hallName,
      time: s.time,
      date: s.date,
      format: s.format,
      published: s.priceKes,
      fromPrice: tp.price,
      estimated: tp.estimated,
    };
  });

  // "Best right now" for two people, across every show of the day.
  let bestNow: { seats: string[]; item: ShowItem; score: number } | null = null;
  for (const it of items) {
    const hall = hallForShow(halls[it.hallId], it.id);
    const plan = planShow(hall, scoreHall(hall), { n: 2 }, it.published);
    if (plan.best && plan.best.kind !== "split" && (!bestNow || plan.best.score > bestNow.score))
      bestNow = { seats: plan.best.seats, item: it, score: plan.best.score };
  }
  const from = items.length ? items.reduce((a, b) => (b.fromPrice < a.fromPrice ? b : a)) : null;
  const formats = [...new Set(items.map((i) => i.format))];
  const runtime = movie.runtimeMin ? `${Math.floor(movie.runtimeMin / 60)}h ${String(movie.runtimeMin % 60).padStart(2, "0")}m` : null;

  return (
    <div className="mx-auto w-full max-w-7xl px-5 pt-8">
      <Link href={`/?city=${city}&date=${date}`} className="inline-flex items-center gap-2 text-[15px] font-semibold text-zinc-300 hover:text-white">
        <ArrowLeft size={18} /> All movies
      </Link>

      <section className="mt-8 grid items-end gap-8 lg:grid-cols-[1fr_minmax(0,560px)]">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
          <Poster movie={movie} zoom={1.9} className="aspect-[2/3] w-40 shrink-0 rounded-2xl ring-1 ring-white/10 sm:w-52" />
          <div className="min-w-0">
            <h1 className="text-4xl font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-6xl">{movie.title}</h1>
            <p className="mt-3 text-lg font-semibold text-zinc-300">Showtimes &amp; best seats in {cityName(city)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-zinc-400">
              <span className="rounded-md border border-white/25 px-2 py-0.5 text-sm font-bold text-white">{movie.rating}</span>
              {runtime && (
                <span className="flex items-center gap-1.5">
                  <Clock size={15} /> {runtime}
                </span>
              )}
              {movie.genres.length > 0 && <span>· {movie.genres.join(", ")}</span>}
              {movie.language && <span>· {movie.language}</span>}
            </div>
            {movie.synopsis && <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">{movie.synopsis}</p>}
            {movie.trailerYoutubeId && (
              <div className="mt-4">
                <TrailerButton movie={movie} variant="pill" />
              </div>
            )}
          </div>
        </div>

        <div className="card p-6">
          <div className="grid grid-cols-3 divide-x divide-white/10 text-center">
            <Stat value={String(items.length)} label={items.length === 1 ? "Show" : "Shows"} />
            <Stat value={String(Object.keys(halls).length)} label={Object.keys(halls).length === 1 ? "Cinema" : "Cinemas"} />
            <Stat value={from ? `${from.estimated ? "≈" : ""}${formatKes(from.fromPrice).replace("KES ", "")}` : "–"} label="From KES" />
          </div>
          {formats.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-5">
              {formats.map((f) => (
                <span key={f} className="rounded-full bg-ink-700 px-3 py-1 text-sm font-medium text-zinc-200">
                  {f}
                </span>
              ))}
            </div>
          )}
          <p className="mt-4 text-[15px] leading-relaxed text-zinc-400">
            {bestNow ? (
              <>
                Best right now: <b className="text-white">{bestNow.seats.map((s) => s.replace(":", "")).join(", ")}</b> at{" "}
                {bestNow.item.brand} {bestNow.item.place}
                {bestNow.item.time ? `, ${bestNow.item.time}` : ""}
              </>
            ) : items.length ? (
              "Pick a show below to see the best seats."
            ) : (
              `Not showing in ${cityName(city)} on ${longDate(date)}.`
            )}
          </p>
        </div>
      </section>

      <div className="mt-8">
        <DateCards
          days={dayStrip(today, 14)}
          selected={date}
          available={new Set(dates)}
          href={(iso) => `/movie/${movie.id}?city=${city}&date=${iso}`}
        />
      </div>

      <ShowFinder key={`${city}${date}`} items={items} halls={halls} movieId={movie.id} />
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="px-2">
      <div className="text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">{value}</div>
      <div className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">{label}</div>
    </div>
  );
}
