"use client";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { Clapperboard, LogIn, LogOut, User } from "lucide-react";

export default function Header() {
  const { data: session, status } = useSession();
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-cyan-400 to-emerald-500 text-ink-950">
            <Clapperboard size={18} />
          </span>
          <span>
            Viti<span className="text-cyan-400">254</span>
          </span>
        </Link>
        <nav className="ml-2 hidden gap-4 text-sm text-slate-400 sm:flex">
          <Link href="/" className="hover:text-white">
            Showtimes
          </Link>
          <Link href="/halls" className="hover:text-white">
            Seat maps
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          {status === "loading" ? null : session?.user ? (
            <>
              <Link
                href="/account"
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-slate-300 hover:bg-white/5"
              >
                <User size={16} />
                <span className="max-w-[10rem] truncate">{session.user.name ?? session.user.email}</span>
              </Link>
              <button
                onClick={() => signOut({ callbackUrl: "/" })}
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
                aria-label="Sign out"
              >
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-slate-200 hover:bg-white/5"
            >
              <LogIn size={16} /> Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
