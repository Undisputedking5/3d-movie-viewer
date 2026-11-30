import { NextResponse } from "next/server";
import { todayInNairobi } from "@/lib/cities";
import { findShowtimes, getHall, movieOf } from "@/lib/data";

// GET /api/showtimes?city=nairobi&date=2026-12-17&movie=orbit-zero&format=IMAX
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const result = findShowtimes({
    city: p.get("city") ?? undefined,
    date: p.get("date") ?? todayInNairobi(),
    movie: p.get("movie") ?? undefined,
    format: p.get("format") ?? undefined,
  });
  return NextResponse.json({
    source: result.source,
    showtimes: result.showtimes.map((s) => {
      const hall = getHall(s.hallId)!;
      return { ...s, movieTitle: movieOf(s).title, venue: hall.name, hallName: hall.hallName, city: hall.city, bookingUrl: s.bookingUrl ?? hall.bookingUrl };
    }),
  });
}
