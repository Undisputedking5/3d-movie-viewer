import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Hall, HallFormat, Movie, Showtime } from "./types";
import gardenCity from "@/data/halls/garden-city-imax.json";
import panari from "@/data/halls/panari-screen-1.json";
import sarit from "@/data/halls/sarit-screen-1.json";
import nyali from "@/data/halls/nyali-main-hall.json";
import moviesJson from "@/data/movies.json";
import scheduleJson from "@/data/schedule.json";

export const HALLS = [gardenCity, panari, sarit, nyali] as unknown as Hall[];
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

interface Slot {
  hallId: string;
  movieId: string;
  format: HallFormat;
  times: string[];
  days?: number[];
}

/** Scraped showtimes (from scripts/scrape_showtimes.py) win over the weekly seed template. */
function scrapedShowtimes(): Showtime[] | null {
  const p = join(process.cwd(), "data", "showtimes.scraped.json");
  if (!existsSync(p)) return null;
  try {
    const parsed = JSON.parse(readFileSync(p, "utf8"));
    if (parsed?.source !== "scraped" || !Array.isArray(parsed.showtimes) || parsed.showtimes.length === 0) return null;
    return parsed.showtimes as Showtime[];
  } catch {
    return null;
  }
}

function seedShowtimes(date: string): Showtime[] {
  const day = new Date(`${date}T12:00:00+03:00`).getUTCDay();
  if (Number.isNaN(day)) return [];
  return (scheduleJson.slots as Slot[])
    .filter((s) => !s.days || s.days.includes(day))
    .flatMap((s) =>
      s.times.map((time) => ({
        id: `${s.hallId}_${date}_${time.replace(":", "")}`,
        hallId: s.hallId,
        movieId: s.movieId,
        date,
        time,
        format: s.format,
      })),
    );
}

export interface ShowtimeQuery {
  city?: string;
  date: string;
  movie?: string;
  format?: string;
}

export function findShowtimes(q: ShowtimeQuery): { source: "scraped" | "seed"; showtimes: Showtime[] } {
  const scraped = scrapedShowtimes();
  const all = scraped ? scraped.filter((s) => s.date === q.date) : seedShowtimes(q.date);
  const showtimes = all
    .filter((s) => {
      const hall = getHall(s.hallId);
      if (!hall) return false;
      if (q.city && hall.city !== q.city) return false;
      if (q.movie && q.movie !== "all" && s.movieId !== q.movie) return false;
      if (q.format && q.format !== "All" && s.format !== q.format) return false;
      return true;
    })
    .sort((a, b) => a.time.localeCompare(b.time));
  return { source: scraped ? "scraped" : "seed", showtimes };
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Real availability lives on the cinema's own system. Until a live feed exists we
 * simulate per-show occupancy deterministically, so every showtime has its own
 * (stable) pattern of booked seats.
 */
export function hallForShow(hall: Hall, showKey?: string): Hall {
  if (!showKey) return hall;
  let s = hash(`${hall.id}|${showKey}`);
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const evening = /_(1[7-9]|2\d)/.test(showKey) ? 0.12 : 0;
  return {
    ...hall,
    rows: hall.rows.map((row, i) => {
      const density = 0.1 + evening + 0.3 * Math.sin((Math.PI * (i + 0.5)) / hall.rows.length);
      return {
        ...row,
        seats: row.seats.map((seat) =>
          seat.status === "aisle_gap" ? seat : { ...seat, status: rand() < density ? "booked" : "available" },
        ),
      };
    }),
  };
}
