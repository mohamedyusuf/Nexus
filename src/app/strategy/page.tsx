"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, ensureSeeded } from "@/lib/client";
import { compact, money } from "@/lib/format";
import type { BankStrategy } from "@/lib/types";
import { PageHeader, ScoreBar } from "@/components/ui";

export default function StrategyPage() {
  const [strategy, setStrategy] = useState<BankStrategy | null>(null);
  const [expanding, setExpanding] = useState(false);

  async function load() {
    await ensureSeeded();
    setStrategy(await api<BankStrategy>("/api/strategy"));
  }

  useEffect(() => {
    load();
  }, []);

  async function expand() {
    setExpanding(true);
    await api("/api/seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "expand", count: 3000 }),
    });
    await load();
    setExpanding(false);
  }

  if (!strategy) return <div className="text-muted">Building the bank-wide strategy…</div>;

  return (
    <div>
      <PageHeader
        kicker="Bank-Wide Training Strategy"
        title="Academy investment case"
        subtitle="An EXCO-ready plan derived from CV evidence: readiness, critical gaps, academy design, budget, and a four-quarter roadmap. Expand the modelled workforce to 3,000 to stress-test capacity."
        actions={
          <button
            onClick={expand}
            disabled={expanding}
            className="border border-gold bg-gold/10 px-4 py-2 text-sm text-gold disabled:opacity-50"
          >
            {expanding ? "Scaling…" : "Scale to 3,000 profiles"}
          </button>
        }
      />

      <div className="grid grid-cols-4 gap-4">
        {[
          ["Workforce in model", compact(strategy.workforceSize)],
          ["Average readiness", `${strategy.avgReadiness}%`],
          ["Critical-gap population", compact(strategy.criticalGapCount)],
          ["Indicative annual budget", money(strategy.estimatedAnnualTrainingBudgetUsd)],
        ].map(([label, value]) => (
          <div key={label} className="kpi p-5">
            <div className="text-[11px] uppercase tracking-[0.16em] text-muted">{label}</div>
            <div className="mt-3 font-serif text-[28px] leading-none">{value}</div>
          </div>
        ))}
      </div>

      <div className="panel mt-6 p-6">
        <h2 className="font-serif text-2xl">Executive summary</h2>
        <p className="mt-3 max-w-4xl text-[15px] leading-relaxed text-muted">{strategy.executiveSummary}</p>
        <div className="mt-4 text-[13px] text-gold">Projected benefit-to-cost multiple {strategy.projectedRoiMultiple}x</div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4">
        {strategy.strategicPriorities.map((item, idx) => (
          <div key={item.title} className="panel p-5">
            <div className="text-[11px] uppercase tracking-[0.18em] text-gold">Priority 0{idx + 1} · {item.horizon}</div>
            <h3 className="mt-2 font-serif text-xl">{item.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-muted">{item.rationale}</p>
            <p className="mt-3 text-sm">{item.impact}</p>
          </div>
        ))}
      </div>

      <div className="panel mt-6 p-5">
        <h2 className="mb-4 font-serif text-xl">Skill demand versus supply</h2>
        <div className="h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={strategy.skillHeatmap}>
              <CartesianGrid stroke="#2a3854" vertical={false} />
              <XAxis dataKey="skill" stroke="#8b9bb4" fontSize={10} interval={0} angle={-25} textAnchor="end" height={80} />
              <YAxis stroke="#8b9bb4" fontSize={11} />
              <Tooltip contentStyle={{ background: "#151f35", border: "1px solid #2a3854" }} />
              <Bar dataKey="demand" fill="#4d8dff" />
              <Bar dataKey="gap" fill="#c9a227" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel mt-6 overflow-hidden">
        <div className="border-b border-line px-5 py-3 font-serif text-xl">Academy programmes</div>
        <table className="w-full text-left text-[13px]">
          <thead className="text-[11px] uppercase tracking-wider text-muted">
            <tr className="border-b border-line">
              <th className="px-5 py-3 font-normal">Programme</th>
              <th className="px-5 py-3 font-normal">Audience</th>
              <th className="px-5 py-3 font-normal">Seats</th>
              <th className="px-5 py-3 font-normal">Hours</th>
              <th className="px-5 py-3 font-normal">Cost</th>
            </tr>
          </thead>
          <tbody>
            {strategy.academyPrograms.map((p) => (
              <tr key={p.name} className="border-b border-line/70">
                <td className="px-5 py-3">
                  {p.name}
                  <div className="text-[11px] text-muted">{p.skills.join(" · ")}</div>
                </td>
                <td className="px-5 py-3 text-muted">{p.audience}</td>
                <td className="px-5 py-3">{compact(p.seats)}</td>
                <td className="px-5 py-3">{p.hours}</td>
                <td className="px-5 py-3 text-gold">{money(p.costUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 grid grid-cols-4 gap-4">
        {strategy.quarterlyRoadmap.map((q) => (
          <div key={q.quarter} className="panel p-5">
            <div className="text-gold">{q.quarter}</div>
            <div className="mt-2 font-serif text-xl">{q.focus}</div>
            <ul className="mt-3 space-y-1 text-[12px] text-muted">
              {q.programs.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <div className="mt-4 text-[12px]">{q.kpi}</div>
          </div>
        ))}
      </div>

      <div className="panel mt-6 p-5">
        <h2 className="mb-4 font-serif text-xl">Department readiness</h2>
        <div className="space-y-4">
          {strategy.departmentReadiness.map((d) => (
            <div key={d.department}>
              <div className="mb-1 flex justify-between text-[13px]">
                <span>
                  {d.department} <span className="text-muted">({compact(d.headcount)})</span>
                </span>
                <span className="text-muted">
                  {d.avgReadiness}% · top gap {d.topGap}
                </span>
              </div>
              <ScoreBar value={d.avgReadiness} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
