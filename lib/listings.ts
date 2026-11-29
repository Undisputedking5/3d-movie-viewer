import type { Hall, Movie, Showtime } from "./types";
import { datesWithShowtimes, findShowtimes, getHall, movieOf } from "./data";

/** "Century Cinemax — Garden City Mall" → { brand: "Century Cinemax", place: "Garden City Mall" } */
export function venueParts(hall: Hall) {
  const [brand, place] = hall.name.split(" — ");
  return { brand, place: place ?? hall.hallName };
}

/** Cheapest ticket for a showtime: the published price, else the hall's cheapest row (an estimate). */
export function ticketPrice(s: Showtime, hall: Hall) {
  if (s.priceKes) return { price: s.priceKes, estimated: false };
  return { price: Math.min(...hall.rows.map((r) => r.priceKes)), estimated: true };
}

export function movieLanguage(m: Movie) {
  return m.language?.split(" ")[0] ?? "English";
}

export interface MovieSummary {
  movie: Movie;
  shows: number;
  cinemas: number;
  fromPrice: number;
  fromEstimated: boolean;
  formats: string[];
  language: string;
}

/** One card per movie playing in a city on a date. */
export function moviesOn(city: string, date: string): MovieSummary[] {
  const byMovie = new Map<string, Showtime[]>();
  for (const s of findShowtimes({ city, date }).showtimes) byMovie.set(s.movieId, [...(byMovie.get(s.movieId) ?? []), s]);
  return [...byMovie.values()]
    .map((shows) => {
      const movie = movieOf(shows[0]);
      const prices = shows.map((s) => ticketPrice(s, getHall(s.hallId)!));
      const min = prices.reduce((a, b) => (b.price < a.price ? b : a));
      return {
        movie,
        shows: shows.length,
        cinemas: new Set(shows.map((s) => s.hallId)).size,
        fromPrice: min.price,
        fromEstimated: min.estimated,
        formats: [...new Set(shows.map((s) => s.format))],
        language: movieLanguage(movie),
      };
    })
    .sort((a, b) => b.shows - a.shows || a.movie.title.localeCompare(b.movie.title));
}

/** Dates in a city that list this movie. */
export function datesForMovie(city: string, movieId: string) {
  return datesWithShowtimes(city).filter((d) => findShowtimes({ city, date: d, movie: movieId }).showtimes.length > 0);
}

/** The next `count` days from `from`, as ISO dates with short labels. */
export function dayStrip(from: string, count: number) {
  const base = new Date(`${from}T12:00:00+03:00`);
  const fmt = (o: Intl.DateTimeFormatOptions, d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", ...o }).format(d);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(base.getTime() + i * 86400000);
    return {
      iso: new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(d),
      weekday: i === 0 ? "Today" : fmt({ weekday: "short" }, d),
      day: fmt({ day: "numeric" }, d),
      month: fmt({ month: "short" }, d),
    };
  });
}

export function longDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", weekday: "short", day: "numeric", month: "short" }).format(
    new Date(`${iso}T12:00:00+03:00`),
  );
}
