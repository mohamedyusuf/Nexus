"use client";

import { FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BriefcaseBusiness, Loader2, LockKeyhole } from "lucide-react";

export default function LoginPage() {
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "/";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onLogin(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Login failed.");
      }
      const target = from.startsWith("/login") ? "/" : from;
      window.location.href = target;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-6 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center border border-gold/40 bg-surface text-gold">
            <BriefcaseBusiness size={22} />
          </div>
          <h1 className="font-serif text-[36px] leading-none tracking-tight">NEXUS</h1>
          <p className="mt-2 text-[11px] uppercase tracking-[0.22em] text-gold-dim">
            Talent Intelligence Platform
          </p>
          <div className="gold-rule mx-auto mt-5 w-32" />
        </div>

        <div className="panel p-8">
          <div className="mb-6 flex items-center gap-2 text-gold">
            <LockKeyhole size={16} />
            <span className="text-[12px] uppercase tracking-[0.18em]">Administrator Sign In</span>
          </div>

          <form onSubmit={onLogin} className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[12px] uppercase tracking-wider text-muted">
                Username
              </span>
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full border border-line bg-bg-soft px-3 py-2.5 text-sm outline-none focus:border-gold/60"
                required
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12px] uppercase tracking-wider text-muted">
                Password
              </span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-line bg-bg-soft px-3 py-2.5 text-sm outline-none focus:border-gold/60"
                required
              />
            </label>

            {error ? <p className="text-sm text-rose">{error}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 bg-gold px-4 py-2.5 text-[13px] font-medium text-bg transition hover:bg-gold/90 disabled:opacity-60"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              Sign in
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-[11px] text-muted">
          Meridian Commercial Bank · Confidential · HR &amp; L&amp;D
        </p>
      </div>
    </div>
  );
}
