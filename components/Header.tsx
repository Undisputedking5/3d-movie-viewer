"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { signOut, useSession } from "next-auth/react";
import { Check, ChevronDown, LogOut, MapPin, User } from "lucide-react";
import { CITIES, cityName, isCity } from "@/lib/cities";
import Logo from "./Logo";

function useCity() {
  const pathname = usePathname();
  const sp = useSearchParams();
  const first = pathname.split("/")[1];
  if (isCity(first)) return first;
  const q = sp.get("city");
  return q && isCity(q) ? q : "nairobi";
}

function CityPicker() {
  const city = useCity();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);

  const choose = (slug: string) => {
    setOpen(false);
    // Movie and cinema pages keep their place; everything else goes to the city's movies.
    if (pathname.startsWith("/movie/") || pathname === "/cinemas") {
      const p = new URLSearchParams(window.location.search);
      p.set("city", slug);
      router.push(`${pathname}?${p}`);
    } else router.push(`/?city=${slug}`);
  };

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="pill h-11 pl-2 hover:bg-ink-800" aria-haspopup="listbox" aria-expanded={open}>
        <span className="grid h-7 w-7 place-items-center rounded-full bg-amber-400/10 text-brand">
          <MapPin size={15} />
        </span>
        {cityName(city)}
        <ChevronDown size={16} className={`text-zinc-500 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-2xl border border-white/10 bg-ink-850 p-1.5 shadow-2xl shadow-black/60">
          {CITIES.map((c) => (
            <li key={c.slug}>
              <button
                role="option"
                aria-selected={c.slug === city}
                onClick={() => choose(c.slug)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/5"
              >
                {c.name}
                {c.slug === city && <Check size={15} className="text-brand" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const noop = () => () => {};
/** False while hydrating, so the first client render matches the server HTML. */
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

export default function Header() {
  const { data: session, status } = useSession();
  const hydrated = useHydrated();
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center gap-3 px-5">
        <Link href="/" aria-label="Viti254 home">
          <Logo />
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <Suspense fallback={<span className="pill h-11 w-32" />}>
            <CityPicker />
          </Suspense>
          {!hydrated || status === "loading" ? (
            <span className="h-11 w-24" />
          ) : session?.user ? (
            <>
              <Link href="/account" className="pill h-11 hover:bg-ink-800">
                <User size={16} />
                <span className="hidden max-w-[9rem] truncate sm:inline">{session.user.name ?? session.user.email}</span>
              </Link>
              <button onClick={() => signOut({ callbackUrl: "/" })} className="pill h-11 px-3.5 hover:bg-ink-800" aria-label="Sign out">
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <Link href="/login" className="pill h-11 hover:bg-ink-800">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
