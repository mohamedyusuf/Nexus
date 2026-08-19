"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchEmployees, ensureSeeded } from "@/lib/client";
import type { Employee } from "@/lib/types";
import { PageHeader, ScoreBar } from "@/components/ui";

export default function CareerPage() {
  const [items, setItems] = useState<Employee[]>([]);

  useEffect(() => {
    (async () => {
      await ensureSeeded();
      const known = await fetchEmployees(new URLSearchParams({ source: "known-cv", pageSize: "20" }));
      const high = await fetchEmployees(new URLSearchParams({ pageSize: "40" }));
      const merged = [...known.items, ...high.items.filter((e) => e.analysis.mobilityScore >= 55)];
      const unique = [...new Map(merged.map((e) => [e.id, e])).values()]
        .sort((a, b) => b.analysis.mobilityScore - a.analysis.mobilityScore)
        .slice(0, 24);
      setItems(unique);
    })();
  }, []);

  return (
    <div>
      <PageHeader
        kicker="Career Development"
        title="Mobility and succession paths"
        subtitle="Personal 12/24/36-month plans are generated for every CV. This view highlights submitted employees and high-mobility profiles who can move into scarce bank roles with a structured academy sequence."
      />

      <div className="grid grid-cols-2 gap-4">
        {items.map((emp) => (
          <Link key={emp.id} href={`/employees/${emp.id}`} className="panel p-5 hover:border-gold">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-serif text-2xl">{emp.name}</div>
                <div className="mt-1 text-[13px] text-muted">{emp.currentTitle}</div>
              </div>
              <div className="text-right text-[12px] text-gold">{emp.analysis.mobilityScore}% mobility</div>
            </div>
            <div className="mt-4 text-[13px]">
              Next: {emp.analysis.careerPlan.nextRole}
              <div className="text-muted">Stretch: {emp.analysis.careerPlan.stretchRole}</div>
            </div>
            <div className="mt-4">
              <ScoreBar value={emp.analysis.readinessScore} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-[12px] text-muted">
              <div>
                <div className="text-gold">12m</div>
                {emp.analysis.careerPlan.horizon12[0]?.title}
              </div>
              <div>
                <div className="text-gold">24m</div>
                {emp.analysis.careerPlan.horizon24[0]?.title}
              </div>
              <div>
                <div className="text-gold">36m</div>
                {emp.analysis.careerPlan.horizon36[0]?.title}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
