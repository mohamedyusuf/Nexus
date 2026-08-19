"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchEmployees, fetchTnaReport, ensureSeeded } from "@/lib/client";
import { compact, money } from "@/lib/format";
import { PageHeader, PriorityPill } from "@/components/ui";
import type { Priority } from "@/lib/types";

type TnaResponse = {
  totalNeeds: number;
  byPriority: Record<string, number>;
  byProgram: { program: string; seats: number; hours: number; costUsd: number; skill: string }[];
  items: {
    employeeId: string;
    employee: string;
    department: string;
    title: string;
    skill: string;
    priority: Priority;
    program: string;
    hours: number;
    estimatedCostUsd: number;
    currentLevel: number;
    targetLevel: number;
  }[];
};

export default function TnaPage() {
  const [data, setData] = useState<TnaResponse | null>(null);

  useEffect(() => {
    (async () => {
      await ensureSeeded();
      setData(await fetchTnaReport());
    })();
  }, []);

  if (!data) return <div className="text-muted">Compiling training needs…</div>;

  return (
    <div>
      <PageHeader
        kicker="Training Needs Analysis"
        title="What the bank must teach"
        subtitle="Aggregated from every analysed CV. Critical items should enter the next academy cycle; High items form the departmental curricula; Medium/Low items sit in self-paced catalogues."
      />

      <div className="grid grid-cols-4 gap-4">
        {Object.entries(data.byPriority).map(([key, value]) => (
          <div key={key} className="kpi p-5">
            <div className="text-[11px] uppercase tracking-[0.16em] text-muted">{key}</div>
            <div className="mt-3 font-serif text-[34px]">{compact(value)}</div>
          </div>
        ))}
      </div>

      <div className="panel mt-6 overflow-hidden">
        <div className="border-b border-line px-5 py-3 font-serif text-xl">Programme catalogue demand</div>
        <table className="w-full text-left text-[13px]">
          <thead className="text-[11px] uppercase tracking-wider text-muted">
            <tr className="border-b border-line">
              <th className="px-5 py-3 font-normal">Programme</th>
              <th className="px-5 py-3 font-normal">Skill</th>
              <th className="px-5 py-3 font-normal">Seats</th>
              <th className="px-5 py-3 font-normal">Hours</th>
              <th className="px-5 py-3 font-normal">Estimated cost</th>
            </tr>
          </thead>
          <tbody>
            {data.byProgram.map((row) => (
              <tr key={row.program} className="border-b border-line/70">
                <td className="px-5 py-3">{row.program}</td>
                <td className="px-5 py-3 text-muted">{row.skill}</td>
                <td className="px-5 py-3">{compact(row.seats)}</td>
                <td className="px-5 py-3">{row.hours}</td>
                <td className="px-5 py-3 text-gold">{money(row.costUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel mt-6 overflow-hidden">
        <div className="border-b border-line px-5 py-3 font-serif text-xl">Individual training actions</div>
        <table className="w-full text-left text-[13px]">
          <thead className="text-[11px] uppercase tracking-wider text-muted">
            <tr className="border-b border-line">
              <th className="px-5 py-3 font-normal">Employee</th>
              <th className="px-5 py-3 font-normal">Department</th>
              <th className="px-5 py-3 font-normal">Skill</th>
              <th className="px-5 py-3 font-normal">Gap</th>
              <th className="px-5 py-3 font-normal">Priority</th>
            </tr>
          </thead>
          <tbody>
            {data.items.slice(0, 80).map((row) => (
              <tr key={`${row.employeeId}-${row.skill}-${row.program}`} className="border-b border-line/70">
                <td className="px-5 py-3">
                  <Link href={`/employees/${row.employeeId}`} className="hover:text-gold">
                    {row.employee}
                  </Link>
                </td>
                <td className="px-5 py-3 text-muted">{row.department}</td>
                <td className="px-5 py-3">{row.skill}</td>
                <td className="px-5 py-3 text-muted">
                  {row.currentLevel} → {row.targetLevel}
                </td>
                <td className="px-5 py-3">
                  <PriorityPill priority={row.priority} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
