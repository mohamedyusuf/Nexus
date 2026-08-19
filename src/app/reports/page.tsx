"use client";

import { useEffect, useState } from "react";
import { api, ensureSeeded } from "@/lib/client";
import { compact, money } from "@/lib/format";
import type { BankStrategy } from "@/lib/types";
import { PageHeader } from "@/components/ui";

export default function ReportsPage() {
  const [strategy, setStrategy] = useState<BankStrategy | null>(null);

  useEffect(() => {
    (async () => {
      await ensureSeeded();
      setStrategy(await api<BankStrategy>("/api/strategy"));
    })();
  }, []);

  if (!strategy) return <div className="text-muted">Preparing the executive pack…</div>;

  return (
    <div>
      <PageHeader
        kicker="Executive Report"
        title="HR Committee briefing"
        subtitle="Print or export this page for EXCO, HR Committee, and the Academy board. Figures refresh automatically whenever CVs are ingested or the workforce model is scaled."
        actions={
          <button onClick={() => window.print()} className="no-print border border-gold bg-gold/10 px-4 py-2 text-sm text-gold">
            Print / Save PDF
          </button>
        }
      />

      <article className="panel p-8">
        <div className="text-[11px] uppercase tracking-[0.22em] text-gold">NEXUS TNA · Confidential</div>
        <h2 className="mt-3 font-serif text-[34px] leading-tight">Bank-Wide Training Needs & Development Analysis</h2>
        <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-muted">{strategy.executiveSummary}</p>

        <div className="gold-rule my-8" />

        <div className="grid grid-cols-4 gap-6">
          <div>
            <div className="text-[11px] uppercase text-muted">Workforce</div>
            <div className="mt-1 font-serif text-3xl">{compact(strategy.workforceSize)}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-muted">Readiness</div>
            <div className="mt-1 font-serif text-3xl">{strategy.avgReadiness}%</div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-muted">Critical gaps</div>
            <div className="mt-1 font-serif text-3xl">{compact(strategy.criticalGapCount)}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-muted">Budget</div>
            <div className="mt-1 font-serif text-3xl">{money(strategy.estimatedAnnualTrainingBudgetUsd)}</div>
          </div>
        </div>

        <h3 className="mt-10 font-serif text-2xl">Strategic priorities</h3>
        <ol className="mt-4 space-y-4">
          {strategy.strategicPriorities.map((p, i) => (
            <li key={p.title}>
              <div className="text-[15px]">
                {i + 1}. {p.title} <span className="text-muted">({p.horizon})</span>
              </div>
              <div className="mt-1 text-sm text-muted">{p.rationale} {p.impact}</div>
            </li>
          ))}
        </ol>

        <h3 className="mt-10 font-serif text-2xl">Academy design</h3>
        <table className="mt-4 w-full text-left text-[13px]">
          <thead className="text-[11px] uppercase tracking-wider text-muted">
            <tr className="border-b border-line">
              <th className="py-2 font-normal">Programme</th>
              <th className="py-2 font-normal">Seats</th>
              <th className="py-2 font-normal">Investment</th>
            </tr>
          </thead>
          <tbody>
            {strategy.academyPrograms.map((p) => (
              <tr key={p.name} className="border-b border-line/70">
                <td className="py-3">
                  {p.name}
                  <div className="text-[11px] text-muted">{p.audience}</div>
                </td>
                <td className="py-3">{compact(p.seats)}</td>
                <td className="py-3">{money(p.costUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3 className="mt-10 font-serif text-2xl">12-month roadmap</h3>
        <div className="mt-4 grid grid-cols-4 gap-4">
          {strategy.quarterlyRoadmap.map((q) => (
            <div key={q.quarter} className="border border-line p-4">
              <div className="text-gold">{q.quarter}</div>
              <div className="mt-2 text-[15px]">{q.focus}</div>
              <div className="mt-3 text-[12px] text-muted">{q.kpi}</div>
            </div>
          ))}
        </div>

        <p className="mt-10 text-[12px] text-muted">
          Generated {new Date(strategy.generatedAt).toLocaleString()} · Source: analysed employee CVs and competency framework · Not a regulatory filing.
        </p>
      </article>
    </div>
  );
}
