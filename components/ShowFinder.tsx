"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, LayoutGrid, Minus, Plus, Search, Wand2 } from "lucide-react";
import type { Hall } from "@/lib/types";
import { hallForShow } from "@/lib/occupancy";
import { scoreHall } from "@/lib/seatScoring";
import { planShow, viewLabel, type ShowPlan } from "@/lib/showPlan";
import { formatKes, groupThousands } from "@/lib/cities";
import MiniSeatMap from "./MiniSeatMap";

export interface ShowItem {
  id: string;
  hallId: string;
  city: string;
  brand: string;
  place: string;
  hallName: string;
  /** "" when the cinema only shows times on its own site. */
  time: string;
  date: string;
  format: string;
  published?: number;
  fromPrice: number;
  estimated: boolean;
}

type Slot = "Morning" | "Afternoon" | "Evening" | "Night" | "On site";
const SLOTS: Slot[] = ["Morning", "Afternoon", "Evening", "Night", "On site"];
const slotOf = (t: string): Slot => {
  if (!t) return "On site";
  const h = Number(t.slice(0, 2));
  return h < 12 ? "Morning" : h < 17 ? "Afternoon" : h < 21 ? "Evening" : "Night";
};
const PRICE_CAPS = [null, 800, 1000, 1500] as const;

export default function ShowFinder({ items, halls, movieId }: { items: ShowItem[]; halls: Record<string, Hall>; movieId: string }) {
  const [n, setN] = useState(2);
  const [tab, setTab] = useState<"best" | "all">("best");
  const [slot, setSlot] = useState<Slot | null>(null);
  const [centreOnly, setCentreOnly] = useState(false);
  const [notTooClose, setNotTooClose] = useState(true);
  const [cap, setCap] = useState<number | null>(null);
  const [q, setQ] = useState("");

  // Occupancy and seat scores per show don't depend on the filters, so compute them once.
  const base = useMemo(
    () =>
      items.map((it) => {
        const hall = hallForShow(halls[it.hallId], it.id);
        return { it, hall, scores: scoreHall(hall) };
      }),
    [items, halls],
  );

  const planned = useMemo(
    () => base.map((b) => ({ ...b, plan: planShow(b.hall, b.scores, { n, centreOnly, notTooClose }, b.it.published) })),
    [base, n, centreOnly, notTooClose],
  );

  const counts = useMemo(() => {
    const c = new Map<Slot, number>();
    for (const it of items) c.set(slotOf(it.time), (c.get(slotOf(it.time)) ?? 0) + 1);
    return c;
  }, [items]);

  const visible = planned
    .filter((p) => !slot || slotOf(p.it.time) === slot)
    .filter((p) => cap == null || (p.plan.cheapestFree ?? p.it.fromPrice) <= cap)
    .filter((p) => !q || `${p.it.brand} ${p.it.place} ${p.it.hallName}`.toLowerCase().includes(q.trim().toLowerCase()));
  if (tab === "best")
    visible.sort((a, b) => {
      const sa = a.plan.best && a.plan.best.kind !== "split" ? a.plan.best.score : -1;
      const sb = b.plan.best && b.plan.best.kind !== "split" ? b.plan.best.score : -1;
      return sb - sa || (a.it.time || "99").localeCompare(b.it.time || "99");
    });

  if (items.length === 0)
    return <div className="card mt-8 p-12 text-center text-zinc-400">No shows on this day. Try a date with a green dot.</div>;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full border border-white/[0.06] bg-ink-900 p-1.5">
          {(
            [
              ["best", <Wand2 key="i" size={17} />, "Best seats"],
              ["all", <LayoutGrid key="i" size={17} />, "All shows"],
            ] as const
          ).map(([k, icon, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-[15px] font-semibold transition ${
                tab === k ? "bg-ink-700 text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {SLOTS.filter((s) => counts.get(s)).map((s) => (
            <button
              key={s}
              onClick={() => setSlot(slot === s ? null : s)}
              className={`pill h-12 px-5 text-[15px] ${slot === s ? "pill-on" : "hover:bg-ink-800"}`}
            >
              {s === "On site" ? "Times on cinema site" : s}
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${slot === s ? "bg-zinc-200 text-ink-950" : "bg-ink-700 text-zinc-300"}`}>
                {counts.get(s)}
              </span>
            </button>
          ))}
        </div>
        <label className="pill ml-auto h-12 w-full gap-3 px-4 md:w-56">
          <Search size={18} className="text-zinc-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search cinemas"
            className="w-full bg-transparent text-[15px] outline-none placeholder:text-zinc-500"
          />
        </label>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="card p-6 lg:sticky lg:top-24">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[17px] font-bold">Seats together</div>
              <div className="mt-0.5 text-sm leading-snug text-zinc-400">Side by side, no aisle between</div>
            </div>
            <div className="flex items-center gap-1 rounded-full border border-white/10 bg-ink-850 p-1">
              <button
                onClick={() => setN(Math.max(1, n - 1))}
                disabled={n <= 1}
                className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30"
                aria-label="Fewer people"
              >
                <Minus size={16} />
              </button>
              <span className="w-6 text-center text-lg font-bold tabular-nums" aria-live="polite">
                {n}
              </span>
              <button
                onClick={() => setN(Math.min(8, n + 1))}
                disabled={n >= 8}
                className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30"
                aria-label="More people"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
          <div className="my-5 h-px bg-white/10" />
          <Toggle on={centreOnly} set={setCentreOnly} title="Centre seats only" sub="No side seats, only the middle of the hall" />
          <Toggle on={notTooClose} set={setNotTooClose} title="Not too close" sub="Skip rows where the screen overflows your view" />
          <div className="my-5 h-px bg-white/10" />
          <div className="eyebrow">Price per ticket</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRICE_CAPS.map((c) => (
              <button key={String(c)} onClick={() => setCap(c)} className={`pill px-3.5 py-1.5 text-sm ${cap === c ? "pill-on" : "hover:bg-ink-800"}`}>
                {c == null ? "Any" : `≤ ${groupThousands(c)}`}
              </button>
            ))}
          </div>
          <p className="mt-5 text-xs leading-relaxed text-zinc-500">
            Taken seats are simulated: Kenyan cinemas don&apos;t publish live seat maps. Confirm on the cinema&apos;s site.
          </p>
        </aside>

        {visible.length === 0 ? (
          <div className="card p-12 text-center text-zinc-400">No shows match these filters.</div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {visible.map((p) => (
              <ShowCard key={p.it.id} it={p.it} hall={p.hall} plan={p.plan} n={n} movieId={movieId} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Toggle({ on, set, title, sub }: { on: boolean; set: (v: boolean) => void; title: string; sub: string }) {
  return (
    <button onClick={() => set(!on)} className="flex w-full items-start gap-4 py-2 text-left" role="switch" aria-checked={on}>
      <span className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-white" : "bg-ink-600"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full transition-all ${on ? "left-6 bg-ink-950" : "left-1 bg-zinc-400"}`} />
      </span>
      <span>
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="block text-[13px] leading-snug text-zinc-400">{sub}</span>
      </span>
    </button>
  );
}

const initials = (brand: string) =>
  brand
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function ShowCard({ it, hall, plan, n, movieId }: { it: ShowItem; hall: Hall; plan: ShowPlan; n: number; movieId: string }) {
  const together = plan.best && plan.best.kind !== "split";
  const params = new URLSearchParams({ date: it.date, movie: movieId, n: String(n), view: "3d" });
  if (it.time) params.set("time", it.time);
  if (together) params.set("pick", plan.best!.seats.join(","));
  const href = `/${it.city}/show/${it.hallId}?${params.toString().replace(/%2C/gi, ",").replace(/%3A/gi, ":")}`;
  const highlight = new Set(together ? plan.best!.seats : []);

  return (
    <Link href={href} className="card group flex flex-col p-6 transition hover:border-white/20">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-zinc-100 to-zinc-300 text-sm font-extrabold text-ink-950">
          {initials(it.brand)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="eyebrow text-[11px]">{it.brand}</div>
          <div className="truncate text-lg font-bold leading-tight">{it.place}</div>
          <div className="mt-0.5 truncate text-sm text-zinc-400">
            {it.hallName} · {it.format}
          </div>
        </div>
        <div className="text-right">
          {it.time ? (
            <div className="text-2xl font-extrabold tabular-nums tracking-tight">{it.time}</div>
          ) : (
            <div className="max-w-[7rem] text-sm font-semibold leading-tight text-zinc-300">Times on cinema site</div>
          )}
        </div>
      </div>
      <div className="my-5 h-px bg-white/10" />
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="text-sm text-zinc-400">Still free</div>
          <div className="text-[1.7rem] font-extrabold leading-tight tracking-tight">
            {plan.free} {plan.free === 1 ? "seat" : "seats"}
          </div>
          <div className="text-[15px] text-zinc-400">
            Cheapest free seat {it.estimated ? "≈ " : ""}
            {plan.cheapestFree != null ? formatKes(plan.cheapestFree) : "–"}
          </div>
        </div>
        <MiniSeatMap hall={hall} highlight={highlight} className="w-40 shrink-0 sm:w-44" />
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-zinc-400">
          {together ? (
            <>
              <span className="font-semibold text-go">{plan.best!.seats.map((s) => s.replace(":", "")).join(", ")}</span> ·{" "}
              {viewLabel(plan.best!.score)}
            </>
          ) : (
            `No ${n} seats together`
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1.5 font-bold text-brand">
          View seats <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}
