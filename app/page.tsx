import { Box } from "lucide-react";
import DateCards from "@/components/DateCards";
import MovieGrid from "@/components/MovieGrid";
import SectionTabs from "@/components/SectionTabs";
import { cityName, isCity, todayInNairobi } from "@/lib/cities";
import { datesWithShowtimes, hallsInCity, SNAPSHOT } from "@/lib/data";
import { dayStrip, longDate, moviesOn } from "@/lib/listings";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Home({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const today = todayInNairobi();
  const cityParam = one(sp.city) ?? "nairobi";
  const city = isCity(cityParam) ? cityParam : "nairobi";
  const dateParam = one(sp.date);
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) && dateParam >= today ? dateParam : today;

  const movies = moviesOn(city, date);
  const available = new Set(datesWithShowtimes(city));
  const mapped = hallsInCity(city).length > 0;
  const when = date === today ? "today." : `on ${longDate(date)}.`;

  return (
    <div className="mx-auto w-full max-w-7xl px-5 pt-10">
      <SectionTabs active="movies" city={city} date={date} />

      <p className="eyebrow mt-12">Pick a movie, we&apos;ll find the seats</p>
      <h1 className="mt-3 text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-7xl">
        Movies in {cityName(city)} <span className="text-brand">{when}</span>
      </h1>

      {mapped && (
        <div className="mt-8">
          <DateCards days={dayStrip(today, 14)} selected={date} available={available} href={(d) => `/?city=${city}&date=${d}`} />
        </div>
      )}

      {!mapped ? (
        <div className="card mt-10 p-12 text-center">
          <Box className="mx-auto mb-4 text-zinc-500" />
          <h2 className="text-lg font-semibold">No seat maps for {cityName(city)} yet</h2>
          <p className="mx-auto mt-2 max-w-md text-zinc-400">
            We&apos;re mapping auditoriums in {cityName(city)} next. Meanwhile, explore Nairobi and Mombasa.
          </p>
        </div>
      ) : movies.length === 0 ? (
        <div className="card mt-10 p-12 text-center text-zinc-400">
          Nothing listed for {longDate(date)} yet. Cinemas publish about a week ahead; days with a green dot have listings.
        </div>
      ) : (
        <MovieGrid movies={movies} city={city} date={date} />
      )}

      <p className="mt-10 text-xs text-zinc-600">
        Listings copied from the cinemas&apos; websites on {longDate(SNAPSHOT.capturedAt)}. Always confirm on the cinema&apos;s site.
      </p>
    </div>
  );
}
