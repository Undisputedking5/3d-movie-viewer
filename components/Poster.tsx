"use client";
import { useState } from "react";
import type { Movie } from "@/lib/types";

/** Trailer thumbnail cropped to a poster, over the movie's gradient (shown if the image can't load). */
export default function Poster({ movie, className = "", zoom = 1.35 }: { movie: Movie; className?: string; zoom?: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`relative overflow-hidden bg-ink-800 ${className}`} style={{ background: movie.poster }}>
      {movie.posterUrl && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={movie.posterUrl}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ transform: `scale(${zoom})` }}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center p-4 text-center text-lg font-bold leading-tight text-white/80">
          {movie.title}
        </div>
      )}
    </div>
  );
}
