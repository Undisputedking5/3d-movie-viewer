"use client";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";

export default function LoginForm({ github, demo }: { github: boolean; demo: { email: string; password: string } | null }) {
  const router = useRouter();
  const sp = useSearchParams();
  const raw = sp.get("callbackUrl") ?? "/";
  const callbackUrl = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(sp.get("error") ? "Sign in failed. Check your details." : null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "register") {
        const res = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, name }),
        });
        if (!res.ok) {
          setError((await res.json().catch(() => null))?.error ?? "Could not create account.");
          return;
        }
      }
      const res = await signIn("credentials", { email, password, redirect: false });
      if (!res || res.error) {
        setError("Wrong email or password.");
        return;
      }
      router.push(callbackUrl);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const input =
    "h-11 w-full rounded-lg border border-white/10 bg-ink-800 px-3 text-sm outline-none placeholder:text-slate-500 focus:border-cyan-400/60";

  return (
    <div className="rounded-2xl border border-white/10 bg-ink-900/80 p-6 shadow-2xl shadow-black/40">
      <h1 className="text-xl font-semibold">{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
      <p className="mt-1 text-sm text-slate-400">
        Sign in to save seat picks. Browsing and booking work without an account.
      </p>
      <form onSubmit={submit} className="mt-5 space-y-3">
        {mode === "register" && (
          <input className={input} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        )}
        <input
          className={input}
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
        <input
          className={input}
          type="password"
          placeholder={mode === "register" ? "Password (8+ characters)" : "Password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={mode === "register" ? 8 : undefined}
          autoComplete={mode === "register" ? "new-password" : "current-password"}
        />
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <button
          disabled={busy}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 font-semibold text-ink-950 hover:bg-cyan-300 disabled:opacity-60"
        >
          {busy && <Loader2 size={16} className="animate-spin" />}
          {mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>
      {github && (
        <button
          onClick={() => signIn("github", { callbackUrl })}
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-white/10 text-sm hover:bg-white/5"
        >
          <KeyRound size={16} /> Continue with GitHub
        </button>
      )}
      <p className="mt-4 text-center text-sm text-slate-400">
        {mode === "signin" ? "New here? " : "Already have an account? "}
        <button
          onClick={() => {
            setMode(mode === "signin" ? "register" : "signin");
            setError(null);
          }}
          className="text-cyan-400 hover:text-cyan-300"
        >
          {mode === "signin" ? "Create an account" : "Sign in"}
        </button>
      </p>
      {demo && mode === "signin" && (
        <button
          type="button"
          onClick={() => {
            setEmail(demo.email);
            setPassword(demo.password);
          }}
          className="mt-4 w-full rounded-lg border border-dashed border-white/10 px-3 py-2 text-xs text-slate-400 hover:border-white/25"
        >
          Dev mode: fill in the demo account ({demo.email})
        </button>
      )}
    </div>
  );
}
