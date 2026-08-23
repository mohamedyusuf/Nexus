"use client";

import { FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BriefcaseBusiness,
  Check,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  User,
} from "lucide-react";

const FEATURES = [
  "Structured CV ingestion and workforce profiling",
  "Training needs and competency gap analysis",
  "Executive reporting for HR and L&D leadership",
];

export default function LoginPage() {
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "/";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="login-page relative flex min-h-screen overflow-hidden">
      <div className="login-bg-gradient pointer-events-none absolute inset-0" aria-hidden />

      <div className="relative z-10 flex min-h-screen w-full flex-col lg:flex-row">
        <section className="login-panel-left hidden flex-col justify-between border-r p-10 lg:flex lg:w-[44%] xl:w-[40%] xl:p-14">
          <div>
            <div className="flex items-center gap-3">
              <div className="login-icon-box flex h-11 w-11 items-center justify-center border">
                <BriefcaseBusiness size={20} />
              </div>
              <div>
                <div className="font-serif text-[26px] leading-none tracking-tight text-[var(--login-ink)]">
                  NEXUS
                </div>
                <div className="mt-1 text-[10px] uppercase tracking-[0.26em] text-[var(--login-gold)]">
                  Talent Intelligence
                </div>
              </div>
            </div>

            <div className="login-gold-rule mt-10 w-16" />

            <h1 className="mt-8 max-w-md font-serif text-[36px] leading-[1.1] tracking-tight text-[var(--login-ink)] xl:text-[40px]">
              Enterprise workforce intelligence
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[var(--login-muted)]">
              A secure platform for bank-wide talent analysis, training needs assessment, and
              strategic workforce development.
            </p>

            <ul className="mt-10 space-y-3.5">
              {FEATURES.map((feature) => (
                <li key={feature} className="flex items-start gap-3 text-[14px] text-[var(--login-muted)]">
                  <span className="login-feature-icon mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border">
                    <Check size={11} strokeWidth={2.5} />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-2 border-t border-[var(--login-line-soft)] pt-6 text-[12px] text-[var(--login-muted)]">
            <ShieldCheck size={14} className="shrink-0 text-[var(--login-gold)]" />
            Authorized personnel only · Session monitored
          </div>
        </section>

        <section className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10 lg:py-14">
          <div className="w-full max-w-[420px]">
            <div className="mb-8 text-center lg:hidden">
              <div className="login-icon-box mx-auto mb-4 flex h-12 w-12 items-center justify-center border">
                <BriefcaseBusiness size={22} />
              </div>
              <h1 className="font-serif text-[32px] leading-none tracking-tight text-[var(--login-ink)]">
                NEXUS
              </h1>
              <p className="mt-2 text-[11px] uppercase tracking-[0.22em] text-[var(--login-gold)]">
                Talent Intelligence Platform
              </p>
            </div>

            <div className="login-card-wrap overflow-hidden">
              <div className="login-card-accent" />

              <div className="login-card-header border-b px-8 py-7">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center border border-[var(--login-line)] bg-[var(--login-bg-soft)] text-[var(--login-gold)]">
                    <LockKeyhole size={18} />
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--login-gold)]">
                      Secure access
                    </p>
                    <h2 className="mt-0.5 font-serif text-[24px] leading-tight text-[var(--login-ink)]">
                      Sign in
                    </h2>
                  </div>
                </div>
                <p className="mt-4 text-[13px] leading-relaxed text-[var(--login-muted)]">
                  Enter your administrator credentials to access the platform.
                </p>
              </div>

              <form onSubmit={onLogin} className="space-y-5 px-8 py-7">
                <label className="block">
                  <span className="mb-2 block text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--login-muted)]">
                    Username
                  </span>
                  <div className="relative">
                    <User
                      size={15}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--login-muted)]"
                    />
                    <input
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Administrator ID"
                      className="login-input w-full py-3 pl-10 pr-3 text-sm outline-none placeholder:text-[var(--login-muted)]/45"
                      required
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-2 block text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--login-muted)]">
                    Password
                  </span>
                  <div className="relative">
                    <LockKeyhole
                      size={15}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--login-muted)]"
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••"
                      className="login-input w-full py-3 pl-10 pr-11 text-sm outline-none placeholder:text-[var(--login-muted)]/45"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-[var(--login-muted)] transition hover:text-[var(--login-ink)]"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </label>

                {error ? (
                  <div
                    role="alert"
                    className="border border-rose/30 bg-rose/10 px-3.5 py-2.5 text-[13px] text-rose"
                  >
                    {error}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  className="login-submit mt-1 flex w-full items-center justify-center gap-2 px-4 py-3 text-[13px] font-medium tracking-wide text-[#0a0e14] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {loading ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      Authenticating…
                    </>
                  ) : (
                    "Sign in"
                  )}
                </button>
              </form>

              <div className="login-card-footer flex items-center justify-center gap-2 border-t px-8 py-3.5 text-[11px] tracking-wide">
                <ShieldCheck size={12} className="text-[var(--login-gold)]" />
                Encrypted connection · Role-based access control
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
