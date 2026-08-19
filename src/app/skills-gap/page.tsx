"use client";

import { useEffect, useState } from "react";
import { api, ensureSeeded } from "@/lib/client";
import { compact } from "@/lib/format";
import { PageHeader, ScoreBar } from "@/components/ui";

type MatrixRow = {
  roleId: string;
  role: string;
  department: string;
  avgFit: number;
  ready: number;
  developing: number;
  gap: number;
  required: { skill: string; level: number }[];
};

export default function SkillsGapPage() {
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);

  useEffect(() => {
    (async () => {
      await ensureSeeded();
      const res = await api<{ matrix: MatrixRow[] }>("/api/gap");
      setMatrix(res.matrix);
    })();
  }, []);

  return (
    <div>
      <PageHeader
        kicker="Skills Gap Analysis"
        title="Role bench versus demand"
        subtitle="Each bank role is scored against the entire analysed workforce. Ready = fit ≥ 75%. Developing = 50–74%. Gap = below 50%. Thin benches are succession and hiring signals."
      />

      <div className="space-y-4">
        {matrix.map((row) => (
          <div key={row.roleId} className="panel p-5">
            <div className="flex items-start justify-between gap-6">
              <div>
                <div className="font-serif text-2xl">{row.role}</div>
                <div className="mt-1 text-[12px] uppercase tracking-[0.16em] text-muted">{row.department}</div>
              </div>
              <div className="text-right">
                <div className="font-serif text-3xl">{row.avgFit}%</div>
                <div className="text-[11px] text-muted">average fit</div>
              </div>
            </div>
            <div className="mt-4">
              <ScoreBar value={row.avgFit} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-4 text-[13px]">
              <div className="border border-line p-3">
                <div className="text-teal">{compact(row.ready)}</div>
                <div className="text-muted">Ready bench</div>
              </div>
              <div className="border border-line p-3">
                <div className="text-gold">{compact(row.developing)}</div>
                <div className="text-muted">Developing</div>
              </div>
              <div className="border border-line p-3">
                <div className="text-rose">{compact(row.gap)}</div>
                <div className="text-muted">Material gap</div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {row.required.map((req) => (
                <span key={req.skill} className="border border-line px-2 py-1 text-[11px] text-muted">
                  {req.skill} L{req.level}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
