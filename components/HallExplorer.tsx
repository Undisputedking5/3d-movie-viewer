"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Clapperboard,
  Info,
  Volume2,
  VolumeX,
  Box,
  Check,
  ExternalLink,
  Flame,
  LayoutGrid,
  Link2,
  Loader2,
  Minus,
  Plus,
  Save,
  Sparkles,
  Telescope,
  X,
} from "lucide-react";
import type { Hall, Movie, Row, Showtime } from "@/lib/types";
import { findBestBlock, scoreHall } from "@/lib/seatScoring";
import { findSeat, parsePick } from "@/lib/geometry";
import { cityName, formatKes } from "@/lib/cities";
import SeatMap2D from "./SeatMap2D";
import SeatHud, { scoreColor } from "./SeatHud";

const Cinema3DViewer = dynamic(() => import("./Cinema3DViewer"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-slate-500">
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
  // A focused seat that no longer exists (e.g. after switching halls) is ignored.
  const focus = focusState && findSeat(hall, focusState) ? focusState : null;
  const [heatmap, setHeatmap] = useState(false);
  const [copied, setCopied] = useState(false);
  const [trailerOn, setTrailerOn] = useState(true);
  const [muted, setMuted] = useState(true);
  const publishedPrice = listing?.priceKes;
  const priceOf = useCallback(
    (row: Row) => {
      if (!publishedPrice) return row.priceKes;
      return row.tier === "Couple" ? publishedPrice * 2 : row.tier === "VIP" ? Math.round(publishedPrice * 1.5) : publishedPrice;
    },
    [publishedPrice],
  );
  const priceEstimated = !publishedPrice;
  const bookingUrl = listing?.bookingUrl ?? hall.bookingUrl;
  const liveSeatLink = /admit-one\.eu\/seats/.test(bookingUrl);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const setPicks = (ids: string[]) => {
    setParams({ pick: ids.length ? ids.join(",") : null });
    setSaveState("idle");
  };

  const onSeatClick = useCallback(
    (id: string) => {
      const f = findSeat(hall, id);
      if (!f) return;
      setFocus(id);
      if (f.seat.status !== "available") return; // booked seats can be previewed but not picked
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

  const focusInfo = focus ? findSeat(hall, focus) : null;
  const focusMetrics = focus ? scores.get(focus) : undefined;

  const pickRows = picks.map((id) => ({ id, ...findSeat(hall, id)!, m: scores.get(id)! }));
  const total = pickRows.reduce((a, p) => a + priceOf(p.row), 0);
  const avgScore = pickRows.length ? Math.round(pickRows.reduce((a, p) => a + p.m.score, 0) / pickRows.length) : 0;
  const seatsCovered = pickRows.reduce((a, p) => a + (p.seat.span ?? 1), 0);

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

  const bestLabel =
    best?.kind === "together"
      ? "together"
      : best?.kind === "across-aisle"
        ? "across an aisle"
        : best?.kind === "split"
          ? "split up (no block free)"
          : "";

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-5">
      {/* Header */}
      <div className="flex flex-wrap items-start gap-3">
        <Link href={`/?city=${hall.city}&date=${date}`} className="mt-1 rounded-lg p-1.5 text-slate-400 hover:bg-white/5" aria-label="Back">
          <ArrowLeft size={18} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="text-xs uppercase tracking-wider text-slate-500">{cityName(hall.city)}</div>
          <h1 className="text-xl font-semibold leading-tight">
            {hall.name} <span className="text-slate-400">· {hall.hallName}</span>
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-400">
            <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-xs font-medium text-amber-300">{listing?.format ?? hall.format}</span>
            {movie ? (
              <span>
                <span className="text-slate-200">{movie.title}</span> · {date}
                {show ? ` · ${show.time}` : listing ? " · times on the cinema's site" : ""}
                {publishedPrice ? ` · ${formatKes(publishedPrice)} per ticket` : ""}
              </span>
            ) : (
              <span>No listings at this hall on {date}</span>
            )}
          </div>
        </div>
      </div>

      {dates.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <CalendarDays size={14} className="shrink-0 text-slate-500" />
          {dates.map((d) => (
            <button
              key={d}
              onClick={() => router.push(`/${hall.city}/show/${hall.id}?date=${d}&n=${n}&view=${view}${movie ? `&movie=${movie.id}` : ""}`)}
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${
                d === date ? "border-amber-400 bg-amber-400/15 text-amber-300" : "border-white/10 text-slate-400 hover:text-slate-200"
              }`}
            >
              {new Intl.DateTimeFormat("en-KE", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Nairobi" }).format(
                new Date(`${d}T12:00:00+03:00`),
              )}
            </button>
          ))}
        </div>
      )}

      {otherShows.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {otherShows.map((s) => (
            <button
              key={s.id}
              onClick={() => goToShow(s)}
              className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs transition ${
                (show ?? listing)?.id === s.id
                  ? "border-cyan-400 bg-cyan-400/10 text-cyan-200"
                  : "border-white/10 text-slate-400 hover:border-white/30 hover:text-slate-200"
              }`}
            >
              {s.time && <span className="font-mono">{s.time} · </span>}
              {s.movieTitle}
              {s.priceKes ? <span className="ml-1 text-amber-300/80">{formatKes(s.priceKes)}</span> : null}
            </button>
          ))}
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-ink-900/80 p-2">
        <div className="flex items-center gap-1 rounded-xl bg-ink-800 p-1">
          <span className="px-2 text-xs text-slate-400">Party</span>
          <button
            className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-30"
            onClick={() => setParams({ n: String(n - 1) })}
            disabled={n <= 1}
            aria-label="Fewer people"
          >
            <Minus size={14} />
          </button>
          <span className="w-5 text-center font-mono text-sm" aria-live="polite">
            {n}
          </span>
          <button
            className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-30"
            onClick={() => setParams({ n: String(n + 1) })}
            disabled={n >= 8}
            aria-label="More people"
          >
            <Plus size={14} />
          </button>
        </div>
        <button
          onClick={pickBest}
          disabled={!best}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3.5 py-2 text-sm font-semibold text-ink-950 shadow-lg shadow-cyan-500/20 hover:brightness-110 disabled:opacity-40"
        >
          <Sparkles size={16} /> Pick Best Seats for Me
        </button>
        {best && (
          <span className="text-xs text-slate-400">
            Best for {n}: <span className="font-mono text-cyan-300">{best.seats.map((s) => s.replace(":", "")).join(", ")}</span>{" "}
            ({best.score}/100, {bestLabel})
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {view === "2d" && (
            <button
              onClick={() => setHeatmap((h) => !h)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs ${heatmap ? "bg-rose-500/20 text-rose-200" : "text-slate-400 hover:bg-white/5"}`}
              aria-pressed={heatmap}
            >
              <Flame size={14} /> Score heatmap
            </button>
          )}
          <div className="flex rounded-xl bg-ink-800 p-1" role="tablist" aria-label="View">
            {(["2d", "3d"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => setParams({ view: v })}
                className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium ${view === v ? "bg-white/10 text-white" : "text-slate-400 hover:text-slate-200"}`}
              >
                {v === "2d" ? <LayoutGrid size={14} /> : <Box size={14} />} {v.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid flex-1 gap-4 lg:grid-cols-[1fr_320px]">
        {/* Main view */}
        <div className="relative min-h-[420px] overflow-hidden rounded-2xl border border-white/10 bg-ink-950">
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
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
                <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
                  {movie?.trailerYoutubeId && (
                    <>
                      <button
                        onClick={() => setTrailerOn((t) => !t)}
                        className="flex items-center gap-1 rounded-lg bg-black/60 px-2.5 py-1.5 text-xs text-slate-200 backdrop-blur hover:bg-black/80"
                      >
                        <Clapperboard size={14} /> {trailerOn ? "Hide trailer" : "Play trailer"}
                      </button>
                      {trailerOn && (
                        <button
                          onClick={() => setMuted((m) => !m)}
                          className="flex items-center gap-1 rounded-lg bg-black/60 px-2.5 py-1.5 text-xs text-slate-200 backdrop-blur hover:bg-black/80"
                          aria-label={muted ? "Unmute trailer" : "Mute trailer"}
                        >
                          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />} {muted ? "Sound off" : "Sound on"}
                        </button>
                      )}
                    </>
                  )}
                  {focus && (
                    <button
                      onClick={() => setFocus(null)}
                      className="flex items-center gap-1 rounded-lg bg-black/60 px-2.5 py-1.5 text-xs text-slate-200 backdrop-blur hover:bg-black/80"
                    >
                      <Telescope size={14} /> Overview
                    </button>
                  )}
                </div>
                <div className="hidden text-right text-[11px] leading-relaxed text-slate-400 sm:block">
                  Click a seat to sit in it · drag to look around · scroll to zoom
                </div>
              </div>
              {focusInfo && focusMetrics && (
                <div className="absolute bottom-3 left-3 w-[min(340px,calc(100%-24px))]">
                  <SeatHud metrics={focusMetrics} row={focusInfo.row} seat={focusInfo.seat} price={priceOf(focusInfo.row)} estimated={priceEstimated} />
                </div>
              )}
              {!focus && (
                <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-black/60 px-3 py-2 text-xs text-slate-300 backdrop-blur">
                  Click any seat to see the screen from there
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto p-3">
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
            </div>
          )}
        </div>

        {/* Side panel */}
        <aside className="flex flex-col gap-3">
          <Legend />
          {view === "2d" && focusInfo && focusMetrics && (
            <SeatHud metrics={focusMetrics} row={focusInfo.row} seat={focusInfo.seat} price={priceOf(focusInfo.row)} estimated={priceEstimated} compact />
          )}
          <div className="rounded-2xl border border-white/10 bg-ink-900/80 p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-medium">Your seats</h2>
              {picks.length > 0 && (
                <button onClick={() => setPicks([])} className="text-xs text-slate-500 hover:text-slate-300">
                  Clear
                </button>
              )}
            </div>
            {pickRows.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400">
                Tap seats on the map, or let us pick the best {n === 1 ? "seat" : `${n} seats`} for you.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-white/5 text-sm">
                {pickRows.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 py-1.5">
                    <button onClick={() => setFocus(p.id)} className="font-mono font-semibold hover:text-amber-300">
                      {p.id.replace(":", "")}
                    </button>
                    <span className="text-xs text-slate-500">{p.row.tier}</span>
                    <span className={`ml-auto font-mono text-xs ${scoreColor(p.m.score)}`}>{p.m.score}</span>
                    <span className="w-20 text-right text-xs tabular-nums text-slate-300">{formatKes(priceOf(p.row))}</span>
                    <button onClick={() => onSeatClick(p.id)} className="text-slate-500 hover:text-rose-300" aria-label={`Remove ${p.id}`}>
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {pickRows.length > 0 && (
              <div className="mt-2 flex items-baseline justify-between border-t border-white/10 pt-2 text-sm">
                <span className="text-slate-400">
                  {seatsCovered} {seatsCovered === 1 ? "person" : "people"} · avg score{" "}
                  <span className={scoreColor(avgScore)}>{avgScore}</span>
                </span>
                <span className="font-semibold tabular-nums">
                  {priceEstimated ? "≈ " : ""}
                  {formatKes(total)}
                </span>
              </div>
            )}
            {seatsCovered > 0 && seatsCovered !== n && (
              <p className="mt-1 text-xs text-amber-300/80">
                Your party is {n}, but you&apos;ve picked seats for {seatsCovered}.
              </p>
            )}

            <a
              href={bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-ink-950 hover:bg-amber-300"
            >
              {liveSeatLink ? "Pick these seats on Nyali's live seat map" : `Book on ${hall.name.split(" — ")[0]}`} <ExternalLink size={15} />
            </a>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Viti254 doesn&apos;t sell tickets. You&apos;ll finish on the cinema&apos;s official site
              {picks.length ? (
                <>
                  ; choose <span className="font-mono text-slate-300">{picks.map((s) => s.replace(":", "")).join(", ")}</span> on their seat map
                </>
              ) : null}
              .
            </p>
            <p className="mt-2 flex gap-1.5 rounded-lg bg-white/5 p-2 text-[11px] leading-relaxed text-slate-400">
              <Info size={13} className="mt-0.5 shrink-0 text-cyan-400" />
              <span>
                Showtimes{publishedPrice ? " and ticket prices" : ""} come from the cinema&apos;s website. Taken seats here are a
                simulation: the cinemas don&apos;t publish live seat maps for other sites to read, so check real availability on
                their booking page.{priceEstimated ? " Prices marked ≈ are estimates." : ""}
              </span>
            </p>

            <div className="mt-3 flex gap-2">
              <button
                onClick={copyLink}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
              >
                {copied ? <Check size={14} /> : <Link2 size={14} />} {copied ? "Copied" : "Share link"}
              </button>
              {signedIn ? (
                <button
                  onClick={save}
                  disabled={!picks.length || saveState === "saving" || saveState === "saved"}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-50"
                >
                  {saveState === "saving" ? <Loader2 size={14} className="animate-spin" /> : saveState === "saved" ? <Check size={14} /> : <Save size={14} />}
                  {saveState === "saved" ? "Saved" : saveState === "error" ? "Retry save" : "Save pick"}
                </button>
              ) : (
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(`/${hall.city}/show/${hall.id}?${sp.toString()}`)}`}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-400 hover:bg-white/5"
                >
                  <Save size={14} /> Sign in to save
                </Link>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Legend() {
  const items = [
    { c: "bg-emerald-600", l: "Available" },
    { c: "bg-slate-700", l: "Booked" },
    { c: "bg-amber-400", l: "Selected" },
    { c: "bg-cyan-400", l: "Recommended" },
    { c: "border border-amber-300", l: "VIP" },
    { c: "border border-pink-400 w-6", l: "Couple" },
  ];
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1.5 rounded-2xl border border-white/10 bg-ink-900/80 px-4 py-3 text-xs text-slate-400">
      {items.map((i) => (
        <span key={i.l} className="flex items-center gap-1.5">
          <span className={`inline-block h-3 w-3.5 rounded-[3px] ${i.c}`} />
          {i.l}
        </span>
      ))}
    </div>
  );
}
