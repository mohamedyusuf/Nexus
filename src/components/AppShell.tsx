"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BriefcaseBusiness,
  Building2,
  DatabaseZap,
  FileSpreadsheet,
  FileUp,
  Gauge,
  GitCompare,
  Layers3,
  LogOut,
  Route,
  ScrollText,
  Users,
} from "lucide-react";
import { clearAllData } from "@/lib/client";

const NAV = [
  { href: "/", label: "Command Center", icon: Gauge },
  { href: "/upload", label: "CV Ingestion", icon: FileUp },
  { href: "/extraction", label: "Data Extraction", icon: FileSpreadsheet },
  { href: "/employees", label: "Workforce", icon: Users },
  { href: "/tna", label: "Training Needs", icon: Layers3 },
  { href: "/skills-gap", label: "Skills Gap", icon: GitCompare },
  { href: "/career", label: "Career Paths", icon: Route },
  { href: "/strategy", label: "Bank Strategy", icon: Building2 },
  { href: "/reports", label: "Executive Report", icon: ScrollText },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [clearing, setClearing] = useState(false);

  async function onLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  async function onClearData() {
    if (
      !window.confirm(
        "Delete all CVs, workforce records, and cached extraction data? This cannot be undone.",
      )
    ) {
      return;
    }
    setClearing(true);
    try {
      await clearAllData();
      window.location.href = "/";
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not clear data.";
      window.alert(
        /internal server error/i.test(message)
          ? "Clear data failed — the dev server may need a restart. Run: npm run dev:clean"
          : message,
      );
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <aside className="fixed inset-y-0 left-0 z-20 flex w-[248px] flex-col border-r border-line bg-bg-soft">
        <div className="px-5 pb-4 pt-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center border border-gold/40 bg-surface text-gold">
              <BriefcaseBusiness size={18} />
            </div>
            <div>
              <div className="font-serif text-[22px] leading-none tracking-tight">NEXUS</div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.22em] text-gold-dim">
                Talent Intelligence
              </div>
            </div>
          </div>
          <div className="gold-rule mt-5" />
          <p className="mt-4 text-[11px] leading-relaxed text-muted">
            Bank-wide CV analysis, TNA, skills-gap, and academy planning for 3,000+ employees.
          </p>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 text-[13px] ${
                  active
                    ? "border-l-2 border-gold bg-surface text-ink"
                    : "border-l-2 border-transparent text-muted hover:bg-surface/70 hover:text-ink"
                }`}
              >
                <Icon size={16} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line px-3 py-4">
          <button
            type="button"
            onClick={onClearData}
            disabled={clearing}
            className="flex w-full items-center gap-3 px-3 py-2 text-[12px] text-muted hover:bg-surface/70 hover:text-amber disabled:opacity-50"
          >
            <DatabaseZap size={15} />
            {clearing ? "Clearing…" : "Clear all data"}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="mt-1 flex w-full items-center gap-3 px-3 py-2 text-[12px] text-muted hover:bg-surface/70 hover:text-ink"
          >
            <LogOut size={15} />
            Sign out
          </button>
          <div className="mt-3 px-3 text-[11px] text-muted">
            Meridian Commercial Bank
            <div className="mt-1 text-gold/80">Confidential · HR & L&D</div>
          </div>
        </div>
      </aside>
      <main className="ml-[248px] min-h-screen">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-bg/90 px-8 py-4 backdrop-blur">
          <div className="text-[12px] uppercase tracking-[0.18em] text-muted">
            Training Needs & Development Analysis Platform
          </div>
          <div className="text-[12px] text-muted">Designed for regulated banking workforces</div>
        </header>
        <div className="px-8 py-8">{children}</div>
      </main>
    </div>
  );
}
