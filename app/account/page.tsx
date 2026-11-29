import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getHall, getMovie } from "@/lib/data";
import { listPicks } from "@/lib/userStore";
import DeletePickButton from "@/components/DeletePickButton";

export const metadata = { title: "My seats — Viti254" };

export default async function AccountPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/account");
  const picks = listPicks(session.user.id);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Hi, {session.user.name ?? session.user.email}</h1>
      <p className="mt-1 text-slate-400">Your saved seat picks.</p>
      {picks.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-white/10 p-8 text-center text-slate-400">
          Nothing saved yet. Open a showtime, pick seats and tap <span className="text-slate-200">Save pick</span>.
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {picks.map((p) => {
            const hall = getHall(p.hallId);
            const movie = p.movieId ? getMovie(p.movieId) : null;
            return (
              <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-ink-900/70 p-4">
                <div className="min-w-0 flex-1">
                  <Link href={p.url} className="font-medium hover:text-cyan-300">
                    {hall ? `${hall.name} · ${hall.hallName}` : p.hallId}
                  </Link>
                  <div className="text-sm text-slate-400">
                    {movie ? `${movie.title} · ` : ""}
                    {p.date}
                    {p.time ? ` · ${p.time}` : ""}
                  </div>
                  <div className="mt-1 font-mono text-sm text-amber-300">{p.seats.map((s) => s.replace(":", "")).join(", ")}</div>
                </div>
                {hall && (
                  <a
                    href={hall.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-amber-300"
                  >
                    Book
                  </a>
                )}
                <DeletePickButton id={p.id} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
