import Link from "next/link";
import { ArrowRight } from "lucide-react";
import MiniSeatMap from "@/components/MiniSeatMap";
import SectionTabs from "@/components/SectionTabs";
import { cityName, isCity, todayInNairobi } from "@/lib/cities";
import { findShowtimes, hallsInCity, movieOf } from "@/lib/data";
import { venueParts } from "@/lib/listings";

export const metadata = { title: "Cinemas — Viti254" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function CinemasPage({ searchParams }: PageProps<"/cinemas">) {
  const sp = await searchParams;
  const today = todayInNairobi();
  const c = one(sp.city) ?? "nairobi";
  const city = isCity(c) ? c : "nairobi";
  const d = one(sp.date);
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : today;
  const halls = hallsInCity(city);
  const shows = findShowtimes({ city, date }).showtimes;

  return (
    <div className="mx-auto w-full max-w-7xl px-5 pt-10">
      <SectionTabs active="cinemas" city={city} date={date} />
      <p className="eyebrow mt-12">Every hall we&apos;ve mapped</p>
      <h1 className="mt-3 text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-6xl">
        Cinemas in {cityName(city)}
        <span className="text-brand">.</span>
      </h1>
      {halls.length === 0 ? (
        <div className="card mt-10 p-12 text-center text-zinc-400">No halls mapped in {cityName(city)} yet.</div>
      ) : (
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {halls.map((h) => {
            const v = venueParts(h);
            const seats = h.rows.reduce((a, r) => a + r.seats.filter((s) => s.number != null).length, 0);
            const playing = [...new Set(shows.filter((s) => s.hallId === h.id).map((s) => movieOf(s).title))];
            return (
              <Link
                key={h.id}
                href={`/${h.city}/show/${h.id}?date=${date}&n=2&view=3d`}
                className="card group flex gap-5 p-6 transition hover:border-white/20"
              >
                <div className="min-w-0 flex-1">
                  <div className="eyebrow">{v.brand}</div>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight">{v.place}</h2>
                  <p className="mt-1 text-sm text-zinc-400">
                    {h.hallName} · {h.format} · {seats} seats
                  </p>
                  <p className="mt-4 line-clamp-2 text-sm text-zinc-300">
                    {playing.length ? `Showing: ${playing.join(", ")}` : "No listings for this date"}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
                    Explore in 3D <ArrowRight size={15} className="transition group-hover:translate-x-0.5" />
                  </span>
                </div>
                <MiniSeatMap hall={h} className="hidden w-44 shrink-0 self-center sm:block" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
