import { NextResponse } from "next/server";
import { getHall, hallForShow } from "@/lib/data";
import { findBestBlock, scoreHall } from "@/lib/seatScoring";

// GET /api/halls/garden-city-imax?show=<showtimeId>&n=2 → full layout, per-seat scores and the best block for n
export async function GET(req: Request, ctx: RouteContext<"/api/halls/[id]">) {
  const { id } = await ctx.params;
  const base = getHall(id);
  if (!base) return NextResponse.json({ error: "Hall not found" }, { status: 404 });
  const p = new URL(req.url).searchParams;
  const hall = hallForShow(base, p.get("show") ?? undefined);
  const scores = scoreHall(hall);
  const n = Number(p.get("n")) || 2;
  return NextResponse.json({
    hall,
    scores: Object.fromEntries([...scores].map(([k, m]) => [k, { ...m, parts: undefined }])),
    best: findBestBlock(hall, n, scores),
  });
}
