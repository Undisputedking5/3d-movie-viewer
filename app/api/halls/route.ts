import { NextResponse } from "next/server";
import { HALLS } from "@/lib/data";

// GET /api/halls?city=nairobi  → hall summaries (no seat arrays)
export async function GET(req: Request) {
  const city = new URL(req.url).searchParams.get("city");
  const halls = HALLS.filter((h) => !city || h.city === city).map(({ rows, ...h }) => ({
    ...h,
    rowCount: rows.length,
    seatCount: rows.reduce((a, r) => a + r.seats.filter((s) => s.number != null).length, 0),
  }));
  return NextResponse.json({ halls });
}
