"use client";
import { useEffect, useState } from "react";
import { Play, X } from "lucide-react";
import type { Movie } from "@/lib/types";

export const youtubeEmbed = (id: string, opts = "") =>
  `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1${opts}`;

/** Poster thumbnail that opens the movie's trailer in a lightbox. */
export default function TrailerButton({
  movie,
  size = "sm",
  variant = "thumb",
}: {
  movie: Movie;
  size?: "sm" | "lg";
  variant?: "thumb" | "pill";
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const dims = size === "lg" ? "h-24 w-40" : "h-16 w-24";
  return (
    <>
      {variant === "pill" ? (
        <button onClick={() => setOpen(true)} disabled={!movie.trailerYoutubeId} className="pill h-11 hover:bg-ink-800">
          <Play size={15} fill="currentColor" /> Watch trailer
        </button>
      ) : (
      <button
          onClick={() => movie.trailerYoutubeId && setOpen(true)}
          disabled={!movie.trailerYoutubeId}
          className={`group relative ${dims} shrink-0 overflow-hidden rounded-md shadow-inner`}
          style={{ background: movie.poster }}
          aria-label={movie.trailerYoutubeId ? `Play ${movie.title} trailer` : movie.title}
        >
          {movie.posterUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={movie.posterUrl} alt="" className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100" loading="lazy" />
          )}
          {movie.trailerYoutubeId && (
            <span className="absolute inset-0 grid place-items-center bg-black/25 transition group-hover:bg-black/10">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-ink-950 shadow">
                <Play size={14} className="ml-0.5" fill="currentColor" />
              </span>
            </span>
          )}
        </button>
      )}
      {open && movie.trailerYoutubeId && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={() => setOpen(false)} role="dialog" aria-label={`${movie.title} trailer`}>
          <div className="relative w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen(false)} className="absolute -top-10 right-0 rounded-lg p-2 text-zinc-300 hover:text-white" aria-label="Close">
              <X />
            </button>
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
              <iframe
                src={youtubeEmbed(movie.trailerYoutubeId, "&autoplay=1")}
                title={`${movie.title} trailer`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <div className="mt-2 text-sm text-zinc-300">{movie.title}</div>
          </div>
        </div>
      )}
    </>
  );
}
