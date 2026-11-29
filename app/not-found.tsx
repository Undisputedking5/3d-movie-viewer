import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-4 py-20 text-center">
      <div className="font-mono text-5xl font-semibold text-cyan-400">404</div>
      <h1 className="mt-3 text-lg font-medium">We couldn&apos;t find that hall</h1>
      <p className="mt-1 text-sm text-slate-400">The link may be old, or the hall is in a different city.</p>
      <Link href="/halls" className="mt-5 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-cyan-300">
        Browse seat maps
      </Link>
    </div>
  );
}
