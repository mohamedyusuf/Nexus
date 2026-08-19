"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ensureSeeded, api } from "@/lib/client";
import { compact, money } from "@/lib/format";
import { PageHeader } from "@/components/ui";

type Stats = {
  total: number;
  uploaded: number;
  avgReadiness: number;
  avgMobility: number;
  criticalPeople: number;
  highFlight: number;
  trainingBudget: number;
  byDepartment: { department: string; headcount: number; avgReadiness: number; critical: number }[];
  priorityCounts: Record<string, number>;
  topPrograms: { name: string; seats: number }[];
};

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      await ensureSeeded();
      setStats(await api<Stats>("/api/stats"));
      setLoading(false);
    })();
  }, []);

  if (loading || !stats) {
    return <div className="text-muted">Assembling the bank-wide talent picture…</div>;
  }

  const kpis = [
    { label: "Profiles analysed", value: compact(stats.total), hint: `${stats.uploaded} from uploaded / known CVs` },
    { label: "Average role readiness", value: `${stats.avgReadiness}%`, hint: "Fit versus recommended target role" },
    { label: "People with critical gaps", value: compact(stats.criticalPeople), hint: "Immediate academy priority" },
    { label: "Indicative TNA budget", value: money(stats.trainingBudget), hint: "Top-3 actions per employee" },
  ];

  return (
    <div>
      <PageHeader
        kicker="Command Center"
        title="Bank-wide talent posture"
        subtitle="Live view of workforce composition, role readiness, and the training load implied by current CVs. Seeded with five submitted employee CVs plus a modelled commercial-bank workforce so executive views are decision-ready at scale."
        actions={
          <Link href="/upload" className="border border-gold bg-gold/10 px-4 py-2 text-sm text-gold">
            Ingest CVs
          </Link>
        }
      />

      <div className="grid grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="kpi p-5">
            <div className="text-[11px] uppercase tracking-[0.16em] text-muted">{kpi.label}</div>
            <div className="mt-3 font-serif text-[34px] leading-none">{kpi.value}</div>
            <div className="mt-3 text-[12px] text-muted">{kpi.hint}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-5 gap-4">
        <div className="panel col-span-3 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl">Readiness by department</h2>
            <span className="text-[11px] uppercase tracking-wider text-muted">Average fit score</span>
          </div>
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.byDepartment} layout="vertical" margin={{ left: 8, right: 8 }}>
                <CartesianGrid stroke="#2a3854" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} stroke="#8b9bb4" fontSize={11} />
                <YAxis
                  type="category"
                  dataKey="department"
                  width={150}
                  stroke="#8b9bb4"
                  fontSize={11}
                />
                <Tooltip
                  contentStyle={{ background: "#151f35", border: "1px solid #2a3854", color: "#e8eef8" }}
                />
                <Bar dataKey="avgReadiness" fill="#c9a227" radius={0} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="panel col-span-2 p-5">
          <h2 className="font-serif text-xl">Training demand by priority</h2>
          <div className="mt-6 space-y-4">
            {Object.entries(stats.priorityCounts).map(([key, value]) => (
              <div key={key}>
                <div className="mb-1 flex justify-between text-[13px]">
                  <span>{key}</span>
                  <span className="text-muted">{compact(value)} actions</span>
                </div>
                <div className="h-1.5 bg-surface-2">
                  <div
                    className={
                      key === "Critical"
                        ? "h-full bg-rose"
                        : key === "High"
                          ? "h-full bg-amber"
                          : key === "Medium"
                            ? "h-full bg-blue"
                            : "h-full bg-muted"
                    }
                    style={{
                      width: `${Math.min(100, (value / Math.max(...Object.values(stats.priorityCounts), 1)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-8 text-[12px] text-muted">
            Mobility index {stats.avgMobility}% · Elevated flight risk {compact(stats.highFlight)}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="panel p-5">
          <h2 className="font-serif text-xl">Highest-demand academy programmes</h2>
          <div className="mt-4 divide-y divide-line">
            {stats.topPrograms.map((p) => (
              <div key={p.name} className="flex items-center justify-between py-3 text-[13px]">
                <span className="pr-6">{p.name}</span>
                <span className="text-gold">{compact(p.seats)} seats</span>
              </div>
            ))}
          </div>
        </div>
        <div className="panel p-5">
          <h2 className="font-serif text-xl">What to do next</h2>
          <ol className="mt-4 space-y-3 text-[13px] leading-relaxed text-muted">
            <li>1. Review the five submitted CVs under Workforce — they are marked as known uploads.</li>
            <li>2. Open Training Needs to approve Critical and High actions before the next academy cycle.</li>
            <li>3. Use Skills Gap to see which bank roles have no ready bench.</li>
            <li>4. Publish the Bank Strategy pack to EXCO / HR Committee.</li>
          </ol>
          <div className="mt-6 flex gap-3">
            <Link href="/tna" className="border border-line px-3 py-2 text-[13px] hover:border-gold">
              Open TNA
            </Link>
            <Link href="/strategy" className="border border-line px-3 py-2 text-[13px] hover:border-gold">
              Open strategy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
