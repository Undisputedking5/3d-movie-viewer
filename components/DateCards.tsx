import Link from "next/link";

export interface Day {
  iso: string;
  weekday: string;
  day: string;
  month: string;
}

/** A horizontal strip of date cards; days without listings are dimmed but still clickable. */
export default function DateCards({
  days,
  selected,
  available,
  href,
}: {
  days: Day[];
  selected: string;
  available: Set<string>;
  href: (iso: string) => string;
}) {
  return (
    <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1">
      {days.map((d) => {
        const on = d.iso === selected;
        const has = available.has(d.iso);
        return (
          <Link
            key={d.iso}
            href={href(d.iso)}
            scroll={false}
            title={has ? "Listings available" : "No listings published yet"}
            className={`relative flex w-[76px] shrink-0 flex-col items-center rounded-2xl border py-2.5 transition ${
              on
                ? "border-white bg-white text-ink-950"
                : has
                  ? "border-white/10 bg-ink-900 text-white hover:border-white/25"
                  : "border-white/[0.05] bg-transparent text-zinc-600 hover:text-zinc-400"
            }`}
          >
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${on ? "text-zinc-600" : has ? "text-zinc-400" : ""}`}>
              {d.weekday}
            </span>
            <span className="text-[1.6rem] font-bold leading-tight tabular-nums">{d.day}</span>
            <span className={`text-xs ${on ? "text-zinc-600" : has ? "text-zinc-400" : ""}`}>{d.month}</span>
            {has && !on && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-go" />}
          </Link>
        );
      })}
    </div>
  );
}
