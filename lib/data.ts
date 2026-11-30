import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Hall, Movie, Showtime } from "./types";
import gardenCity from "@/data/halls/garden-city-imax.json";
import panari from "@/data/halls/panari-screen-1.json";
import sarit from "@/data/halls/sarit-screen-1.json";
import nyali from "@/data/halls/nyali-main-hall.json";
import gardenCity1 from "@/data/halls/garden-city-hall-1.json";
import gardenCity2 from "@/data/halls/garden-city-hall-2.json";
import gardenCity3 from "@/data/halls/garden-city-hall-3.json";
import junction from "@/data/halls/junction-main-hall.json";
import twoRivers from "@/data/halls/two-rivers-main-hall.json";
import moviesJson from "@/data/movies.json";
import snapshotJson from "@/data/showtimes.json";

export const HALLS = [gardenCity, gardenCity1, gardenCity2, gardenCity3, junction, twoRivers, sarit, panari, nyali] as unknown as Hall[];
export const MOVIES = moviesJson as Movie[];

export const getHall = (id: string) => HALLS.find((h) => h.id === id);
export const getMovie = (id: string) => MOVIES.find((m) => m.id === id);

/** The movie for a showtime; scraped titles we don't know yet get a placeholder card. */
export function movieOf(s: Showtime): Movie {
  return (
    getMovie(s.movieId) ?? {
      id: s.movieId,
      title: s.movieTitle ?? s.movieId,
      rating: "NR",
      runtimeMin: 0,
      genres: [],
      formats: [s.format],
      poster: "linear-gradient(160deg,#475569,#0f172a 70%)",
    }
  );
}
export const hallsInCity = (city: string) => HALLS.filter((h) => h.city === city);

/** Scraped showtimes (from scripts/scrape_showtimes.py) win over the bundled snapshot. */
function scrapedShowtimes(): Showtime[] | null {
  const p = join(process.cwd(), "data", "showtimes.scraped.json");
  if (!existsSync(/*turbopackIgnore: true*/ p)) return null;
  try {
    const parsed = JSON.parse(readFileSync(/*turbopackIgnore: true*/ p, "utf8"));
    if (parsed?.source !== "scraped" || !Array.isArray(parsed.showtimes) || parsed.showtimes.length === 0) return null;
    return parsed.showtimes as Showtime[];
  } catch {
    return null;
  }
}

export const SNAPSHOT = {
  capturedAt: snapshotJson.capturedAt,
  showtimes: snapshotJson.showtimes as Showtime[],
};

function allShowtimes(): { source: "scraped" | "snapshot"; showtimes: Showtime[] } {
  const scraped = scrapedShowtimes();
  return scraped ? { source: "scraped", showtimes: scraped } : { source: "snapshot", showtimes: SNAPSHOT.showtimes };
}

/** Dates (YYYY-MM-DD) that have at least one listing, optionally within a city. */
export function datesWithShowtimes(city?: string): string[] {
  const set = new Set<string>();
  for (const s of allShowtimes().showtimes) {
    if (!city || getHall(s.hallId)?.city === city) set.add(s.date);
  }
  return [...set].sort();
}

export interface ShowtimeQuery {
  city?: string;
  date: string;
  movie?: string;
  format?: string;
}

export function findShowtimes(q: ShowtimeQuery): { source: "scraped" | "snapshot"; showtimes: Showtime[] } {
  const { source, showtimes: every } = allShowtimes();
  const showtimes = every
    .filter((s) => s.date === q.date)
    .filter((s) => {
      const hall = getHall(s.hallId);
      if (!hall) return false;
      if (q.city && hall.city !== q.city) return false;
      if (q.movie && q.movie !== "all" && s.movieId !== q.movie) return false;
      if (q.format && q.format !== "All" && s.format !== q.format) return false;
      return true;
    })
    .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
  return { source, showtimes };
}

export { hallForShow } from "./occupancy";
