import { Clapperboard } from "lucide-react";

export default function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-[1.35rem] font-bold tracking-tight">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-500 text-ink-950 shadow-lg shadow-cyan-500/20">
        <Clapperboard size={19} strokeWidth={2.4} />
      </span>
      <span>
        Viti<span className="text-cyan-400">254</span>
      </span>
    </span>
  );
}
