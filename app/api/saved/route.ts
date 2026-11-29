import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getHall } from "@/lib/data";
import { parsePick } from "@/lib/geometry";
import { addPick, listPicks, removePick } from "@/lib/userStore";

async function userId() {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

export async function GET() {
  const uid = await userId();
  if (!uid) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  return NextResponse.json({ picks: listPicks(uid) });
}

export async function POST(req: Request) {
  const uid = await userId();
  if (!uid) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const b = await req.json().catch(() => null);
  const hall = typeof b?.hallId === "string" ? getHall(b.hallId) : undefined;
  const seats = Array.isArray(b?.seats) ? parsePick(b.seats.join(",")).slice(0, 8) : [];
  if (!hall || seats.length === 0) return NextResponse.json({ error: "Invalid pick" }, { status: 400 });
  const url = typeof b.url === "string" && b.url.startsWith(`/${hall.city}/show/${hall.id}`) ? b.url : `/${hall.city}/show/${hall.id}`;
  const pick = addPick(uid, {
    hallId: hall.id,
    seats,
    date: typeof b.date === "string" ? b.date.slice(0, 10) : "",
    time: typeof b.time === "string" ? b.time.slice(0, 5) : null,
    movieId: typeof b.movieId === "string" ? b.movieId.slice(0, 64) : null,
    url,
  });
  return NextResponse.json({ pick }, { status: 201 });
}

export async function DELETE(req: Request) {
  const uid = await userId();
  if (!uid) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  removePick(uid, id);
  return NextResponse.json({ ok: true });
}
