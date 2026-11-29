import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import HallExplorer from "@/components/HallExplorer";
import { authOptions } from "@/lib/auth";
import { todayInNairobi } from "@/lib/cities";
import { findShowtimes, getHall, hallForShow, movieOf } from "@/lib/data";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ params }: PageProps<"/[city]/show/[hall]">) {
  const { hall: id } = await params;
  const hall = getHall(id);
  return { title: hall ? `${hall.name} · ${hall.hallName} — Viti254` : "Hall not found — Viti254" };
}

export default async function ShowPage({ params, searchParams }: PageProps<"/[city]/show/[hall]">) {
  const { city, hall: hallId } = await params;
  const sp = await searchParams;
  const base = getHall(hallId);
  if (!base || base.city !== city) notFound();

  const dateParam = one(sp.date);
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayInNairobi();
  const shows = findShowtimes({ city, date }).showtimes.filter((s) => s.hallId === hallId);
  const time = one(sp.time);
  const movieId = one(sp.movie);
  const show = shows.find((s) => s.time === time && (!movieId || s.movieId === movieId)) ?? null;
  const hall = hallForShow(base, show?.id);
  const session = await getServerSession(authOptions);

  return (
    <HallExplorer
      hall={hall}
      date={date}
      show={show ? { ...show, movie: movieOf(show) } : null}
      otherShows={shows.map((s) => ({ ...s, movieTitle: movieOf(s).title }))}
      signedIn={!!session?.user}
    />
  );
}
