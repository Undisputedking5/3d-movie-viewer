"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import {
  ArrowLeft,
  Armchair,
  Box,
  Check,
  ExternalLink,
  Eye,
  Flame,
  Info,
  LayoutGrid,
  Link2,
  Loader2,
  Minus,
  Play,
  Plus,
  Save,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { Hall, Movie, Row, Showtime } from "@/lib/types";
import { findBestBlock, scoreHall } from "@/lib/seatScoring";
import { findSeat, parsePick } from "@/lib/geometry";
import { formatKes } from "@/lib/cities";
import { seatPrice, viewLabel } from "@/lib/showPlan";
import SeatMap2D from "./SeatMap2D";
import SeatHud from "./SeatHud";

const Cinema3DViewer = dynamic(() => import("./Cinema3DViewer"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-zinc-500">
      <Loader2 className="animate-spin" />
    </div>
  ),
});

interface Props {
  hall: Hall;
  date: string;
  show: (Showtime & { movie: Movie }) | null;
  otherShows: (Showtime & { movieTitle: string })[];
  /** The selected movie's listing for the day (may have no time). */
  listing: Showtime | null;
  movie: Movie | null;
  /** Dates this hall has listings for. */
  dates: string[];
  signedIn: boolean;
}

const MAX_PICK = 8;

/** Writes query params without a server round-trip; useSearchParams stays in sync. */
function useUrlState() {
  const sp = useSearchParams();
  const set = useCallback((patch: Record<string, string | null>) => {
    const p = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") p.delete(k);
      else p.set(k, v);
    }
    const qs = p.toString().replace(/%2C/gi, ",").replace(/%3A/gi, ":");
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, []);
  return [sp, set] as const;
}

const shortDate = (d: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Nairobi" }).format(
    new Date(`${d}T12:00:00+03:00`),
  );

export default function HallExplorer({ hall, date, show, otherShows, listing, movie, dates, signedIn }: Props) {
  const router = useRouter();
  const [sp, setParams] = useUrlState();

  const n = Math.max(1, Math.min(8, Number(sp.get("n")) || 2));
  const view = sp.get("view") === "2d" ? "2d" : "3d";
  const picks = useMemo(
    () => parsePick(sp.get("pick")).filter((id) => findSeat(hall, id)?.seat.status === "available"),
    [sp, hall],
  );
  const picked = useMemo(() => new Set(picks), [picks]);

  const scores = useMemo(() => scoreHall(hall), [hall]);
  const best = useMemo(() => findBestBlock(hall, n, scores), [hall, n, scores]);
  const recommended = useMemo(() => new Set(best?.seats ?? []), [best]);

  const [focusState, setFocus] = useState<string | null>(picks[0] ?? null);
  const focus = focusState && findSeat(hall, focusState) ? focusState : null;
  const [heatmap, setHeatmap] = useState(false);
  const [copied, setCopied] = useState(false);
  const [trailerOn, setTrailerOn] = useState(true);
  const [muted, setMuted] = useState(true);
  const publishedPrice = listing?.priceKes;
  const priceOf = useCallback((row: Row) => seatPrice(row, publishedPrice), [publishedPrice]);
  const priceEstimated = !publishedPrice;
  const bookingUrl = listing?.bookingUrl ?? hall.bookingUrl;
  const liveSeatLink = /admit-one\.eu\/seats/.test(bookingUrl);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [brand, place] = hall.name.split(" — ");

  const { free, total } = useMemo(() => {
    let free = 0;
    let total = 0;
    for (const r of hall.rows)
      for (const s of r.seats) {
        if (s.number == null) continue;
        total++;
        if (s.status === "available") free++;
      }
    return { free, total };
  }, [hall]);

  const setPicks = (ids: string[]) => {
    setParams({ pick: ids.length ? ids.join(",") : null });
    setSaveState("idle");
  };

  const onSeatClick = useCallback(
    (id: string) => {
      const f = findSeat(hall, id);
      if (!f) return;
      setFocus(id);
      if (f.seat.status !== "available") return; // sold seats can be previewed but not picked
      const current = parsePick(new URLSearchParams(window.location.search).get("pick"));
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id].slice(-MAX_PICK);
      setParams({ pick: next.length ? next.join(",") : null });
      setSaveState("idle");
    },
    [hall, setParams],
  );

  const pickBest = () => {
    if (!best) return;
    setPicks(best.seats);
    setFocus(best.seats[Math.floor((best.seats.length - 1) / 2)]);
  };

  const sitDown = () => {
    if (picks.length) setFocus(picks[0]);
    else if (best) setFocus(best.seats[Math.floor((best.seats.length - 1) / 2)]);
  };

  const focusInfo = focus ? findSeat(hall, focus) : null;
  const focusMetrics = focus ? scores.get(focus) : undefined;

  const pickRows = picks.map((id) => ({ id, ...findSeat(hall, id)!, m: scores.get(id)! }));
  const totalPrice = pickRows.reduce((a, p) => a + priceOf(p.row), 0);
  const avgScore = pickRows.length ? Math.round(pickRows.reduce((a, p) => a + p.m.score, 0) / pickRows.length) : 0;
  const seatsCovered = pickRows.reduce((a, p) => a + (p.seat.span ?? 1), 0);
  const tiers = [...new Set(pickRows.map((p) => p.row.tier))];
  const seatList = picks.map((s) => s.replace(":", "")).join(", ");

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked; ignore */
    }
  };

  const save = async () => {
    setSaveState("saving");
    try {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hallId: hall.id,
          seats: picks,
          date,
          time: show?.time ?? null,
          movieId: show?.movieId ?? null,
          url: window.location.pathname + window.location.search,
        }),
      });
      setSaveState(res.ok ? "saved" : "error");
    } catch {
      setSaveState("error");
    }
  };

  const goToShow = (s: Showtime) => {
    const p = new URLSearchParams({ date: s.date, movie: s.movieId, n: String(n), view });
    if (s.time) p.set("time", s.time);
    router.push(`/${hall.city}/show/${hall.id}?${p}`);
  };

  const backHref = movie ? `/movie/${movie.id}?city=${hall.city}&date=${date}` : `/cinemas?city=${hall.city}&date=${date}`;
  const current = show ?? listing;

  return (
    <div className="flex flex-1 flex-col">
      {/* Title */}
      <div className="mx-auto w-full max-w-7xl px-5 pt-6">
        <Link href={backHref} className="inline-flex items-center gap-2 text-[15px] font-semibold text-zinc-300 hover:text-white">
          <ArrowLeft size={18} /> {movie ? movie.title : "All cinemas"}
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="eyebrow">{brand}</div>
            <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
              {place ?? hall.hallName}
              <span className="text-zinc-500"> · {hall.hallName}</span>
            </h1>
            <p className="mt-1.5 text-zinc-400">
              {movie ? <span className="font-semibold text-zinc-200">{movie.title}</span> : "No listing"} · {listing?.format ?? hall.format} ·{" "}
              {listing?.screen ? `${listing.screen} · ` : ""}
              {shortDate(date)}
              {show ? ` · ${show.time}` : listing ? " · times on the cinema's site" : ""}
              {publishedPrice ? ` · ${formatKes(publishedPrice)} per ticket` : ""}
            </p>
          </div>
        </div>
        {(dates.length > 1 || otherShows.length > 0) && (
          <div className="no-scrollbar -mx-5 mt-4 flex items-center gap-2 overflow-x-auto px-5 pb-1">
            {dates.map((d) => (
              <button
                key={d}
                onClick={() => router.push(`/${hall.city}/show/${hall.id}?date=${d}&n=${n}&view=${view}${movie ? `&movie=${movie.id}` : ""}`)}
                className={`pill px-3.5 py-1.5 text-sm ${d === date ? "pill-on" : "hover:bg-ink-800"}`}
              >
                {shortDate(d)}
              </button>
            ))}
            {dates.length > 1 && otherShows.length > 0 && <span className="mx-1 h-6 w-px shrink-0 bg-white/10" />}
            {otherShows.map((s) => (
              <button
                key={s.id}
                onClick={() => goToShow(s)}
                className={`pill px-3.5 py-1.5 text-sm ${current?.id === s.id ? "border-go bg-go/15 text-emerald-200" : "hover:bg-ink-800"}`}
              >
                {s.time && <span className="font-bold tabular-nums">{s.time}</span>}
                <span className={current?.id === s.id ? "" : "text-zinc-400"}>{s.movieTitle}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="mt-5 border-y border-white/[0.06] bg-ink-950">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 text-sm text-zinc-300">
          <LegendDot className="bg-[#a3343d]" label="Available" />
          <LegendDot className="bg-amber-500" label="Best for your group" />
          <LegendDot className="bg-go" label="Selected" />
          <LegendDot className="bg-zinc-800 ring-1 ring-white/10" label="Sold (simulated)" />
          <span className="ml-auto text-zinc-500">
            {free} of {total} seats free
          </span>
        </div>
      </div>

      {/* Viewer */}
      <div className="relative h-[calc(100svh-76px-140px)] min-h-[420px] bg-black">
        {view === "3d" ? (
          <div className="absolute inset-0">
            <Cinema3DViewer
              hall={hall}
              picked={picked}
              recommended={recommended}
              focus={focus}
              onSeatClick={onSeatClick}
              trailerId={movie?.trailerYoutubeId}
              trailerOn={trailerOn}
              muted={muted}
            />
            <div className="absolute left-4 top-4 inline-flex rounded-full border border-white/10 bg-black/55 p-1 backdrop-blur-xl">
              <button
                onClick={sitDown}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${focus ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"}`}
              >
                <Eye size={16} /> Seat
              </button>
              <button
                onClick={() => setFocus(null)}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${!focus ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"}`}
              >
                <Box size={16} /> Hall
              </button>
            </div>
            {picks.length > 0 && (
              <div className="absolute right-4 top-4 flex max-w-[55%] flex-wrap justify-end gap-2">
                {picks.map((id) => (
                  <button
                    key={id}
                    onClick={() => setFocus(id)}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-bold shadow-lg backdrop-blur-xl transition ${
                      id === focus ? "bg-go text-white" : "bg-black/60 text-zinc-100 ring-1 ring-white/10 hover:bg-black/80"
                    }`}
                  >
                    {id.replace(":", "")}
                  </button>
                ))}
              </div>
            )}
            {focusInfo && focusMetrics ? (
              <div className="absolute bottom-4 left-4 w-[min(420px,calc(100%-32px))]">
                <SeatHud metrics={focusMetrics} row={focusInfo.row} seat={focusInfo.seat} price={priceOf(focusInfo.row)} estimated={priceEstimated} />
              </div>
            ) : (
              <div className="pointer-events-none absolute bottom-4 left-4 rounded-full bg-black/60 px-4 py-2 text-sm text-zinc-300 backdrop-blur-xl">
                Tap any seat to see the screen from there · drag to look around
              </div>
            )}
            {movie?.trailerYoutubeId && (
              <div className="absolute bottom-4 right-4 flex gap-2">
                {trailerOn && (
                  <button
                    onClick={() => setMuted((m) => !m)}
                    className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-black/60 text-zinc-100 backdrop-blur-xl hover:bg-black/80"
                    aria-label={muted ? "Unmute trailer" : "Mute trailer"}
                  >
                    {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                  </button>
                )}
                <button
                  onClick={() => setTrailerOn((t) => !t)}
                  className="flex h-11 items-center gap-2 rounded-full border border-white/10 bg-black/60 px-4 text-sm font-semibold text-zinc-100 backdrop-blur-xl hover:bg-black/80"
                >
                  {trailerOn ? <Square size={14} fill="currentColor" /> : <Play size={15} fill="currentColor" />} Trailer
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="absolute inset-0 overflow-auto bg-ink-950">
            <div className="mx-auto max-w-5xl p-5">
              <div className="mb-3 flex justify-end">
                <button
                  onClick={() => setHeatmap((h) => !h)}
                  className={`pill px-3.5 py-1.5 text-sm ${heatmap ? "pill-on" : "hover:bg-ink-800"}`}
                  aria-pressed={heatmap}
                >
                  <Flame size={14} /> View-quality heatmap
                </button>
              </div>
              <div className="min-w-[620px]">
                <SeatMap2D
                  hall={hall}
                  scores={scores}
                  picked={picked}
                  recommended={recommended}
                  focus={focus}
                  heatmap={heatmap}
                  onSeatClick={onSeatClick}
                  priceOf={priceOf}
                />
              </div>
              {focusInfo && focusMetrics && (
                <div className="sticky bottom-4 mt-4 max-w-sm">
                  <SeatHud metrics={focusMetrics} row={focusInfo.row} seat={focusInfo.seat} price={priceOf(focusInfo.row)} estimated={priceEstimated} compact />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Booking bar */}
      <div className="sticky bottom-0 z-30 border-t border-white/[0.08] bg-ink-900/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-3 px-4 py-3 sm:gap-x-4 sm:px-5 sm:py-4">
          <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
            {pickRows.length ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="truncate text-lg font-extrabold tracking-tight sm:text-xl">{seatList}</span>
                  <button onClick={() => setPicks([])} className="rounded-full p-1 text-zinc-500 hover:bg-white/10 hover:text-white" aria-label="Clear seats">
                    <X size={15} />
                  </button>
                </div>
                <div className="truncate text-sm text-zinc-400">
                  {seatsCovered} × {tiers.join(" / ").toUpperCase()} ·{" "}
                  <b className="text-white">
                    {priceEstimated ? "≈ " : ""}
                    {formatKes(totalPrice)}
                  </b>{" "}
                  · {viewLabel(avgScore)}
                  {seatsCovered !== n && <span className="text-amber-300"> · party of {n}</span>}
                </div>
              </>
            ) : (
              <>
                <div className="text-lg font-extrabold tracking-tight sm:text-xl">Choose your seats</div>
                <div className="text-sm text-zinc-400">
                  {best ? (
                    <>
                      Best for {n}: <b className="text-amber-300">{best.seats.map((s) => s.replace(":", "")).join(", ")}</b> ·{" "}
                      {viewLabel(best.score)}
                      {best.kind === "across-aisle" ? " · across an aisle" : best.kind === "split" ? " · not together" : ""}
                    </>
                  ) : (
                    "This show looks sold out"
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-0.5 rounded-full border border-white/10 bg-ink-850 p-1" title="Seats together">
            <button
              className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30"
              onClick={() => setParams({ n: String(n - 1) })}
              disabled={n <= 1}
              aria-label="Fewer people"
            >
              <Minus size={15} />
            </button>
            <span className="flex w-10 items-center justify-center gap-1 text-sm font-bold tabular-nums" aria-live="polite">
              <Armchair size={14} className="text-zinc-500" />
              {n}
            </span>
            <button
              className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30"
              onClick={() => setParams({ n: String(n + 1) })}
              disabled={n >= 8}
              aria-label="More people"
            >
              <Plus size={15} />
            </button>
          </div>
          <button
            onClick={pickBest}
            disabled={!best}
            className="pill h-11 px-3.5 text-[15px] font-semibold hover:bg-ink-800 disabled:opacity-40 sm:h-12 sm:px-5"
            aria-label="Best seats"
          >
            <Sparkles size={17} className="text-amber-300" /> <span className="hidden sm:inline">Best seats</span>
          </button>
          <button
            onClick={() => setParams({ view: view === "3d" ? "2d" : "3d" })}
            className="pill h-11 px-3.5 text-[15px] font-semibold hover:bg-ink-800 sm:h-12 sm:px-5"
            aria-label={view === "3d" ? "2D map" : "3D view"}
          >
            {view === "3d" ? <LayoutGrid size={17} /> : <Box size={17} />} <span className="hidden sm:inline">{view === "3d" ? "2D map" : "3D view"}</span>
          </button>
          <a
            href={bookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-go px-5 text-[15px] font-bold text-white shadow-lg shadow-emerald-900/40 transition hover:bg-emerald-400 sm:h-12 sm:flex-none sm:px-6"
          >
            <span className="sm:hidden">Book</span>
            <span className="hidden sm:inline">{liveSeatLink ? "Pick seats on Nyali" : `Book on ${brand}`}</span> <ExternalLink size={16} />
          </a>
        </div>
      </div>

      {/* Notes */}
      <div className="mx-auto grid w-full max-w-7xl gap-4 px-5 pt-6 md:grid-cols-[1fr_auto]">
        <p className="flex gap-2.5 text-sm leading-relaxed text-zinc-400">
          <Info size={16} className="mt-0.5 shrink-0 text-zinc-500" />
          <span>
            Viti254 doesn&apos;t sell tickets: you finish on the cinema&apos;s own site
            {picks.length ? (
              <>
                , where you can pick <b className="text-zinc-200">{seatList}</b>
              </>
            ) : null}
            . Showtimes{publishedPrice ? " and prices" : ""} come from the cinema&apos;s website. Sold seats here are simulated
            because the cinemas don&apos;t publish live seat maps, so check availability when you book.
            {priceEstimated ? " Prices marked ≈ are estimates: this cinema shows prices only inside its booking flow." : ""}
            {/centurycinemax/.test(bookingUrl)
              ? " Century lists one set of times next to its date picker, so we show those times for each date it offers."
              : ""}
          </span>
        </p>
        <div className="flex gap-2">
          <button onClick={copyLink} className="pill h-11 hover:bg-ink-800">
            {copied ? <Check size={15} /> : <Link2 size={15} />} {copied ? "Copied" : "Share"}
          </button>
          {signedIn ? (
            <button
              onClick={save}
              disabled={!picks.length || saveState === "saving" || saveState === "saved"}
              className="pill h-11 hover:bg-ink-800 disabled:opacity-50"
            >
              {saveState === "saving" ? <Loader2 size={15} className="animate-spin" /> : saveState === "saved" ? <Check size={15} /> : <Save size={15} />}
              {saveState === "saved" ? "Saved" : saveState === "error" ? "Retry save" : "Save pick"}
            </button>
          ) : (
            <Link
              href={`/login?callbackUrl=${encodeURIComponent(`/${hall.city}/show/${hall.id}?${sp.toString()}`)}`}
              className="pill h-11 text-zinc-400 hover:bg-ink-800"
            >
              <Save size={15} /> Sign in to save
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`inline-block h-4 w-4 rounded-[5px] ${className}`} />
      {label}
    </span>
  );
}
