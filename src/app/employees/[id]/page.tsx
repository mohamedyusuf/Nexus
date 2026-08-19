"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { api } from "@/lib/client";
import { levelLabel } from "@/lib/format";
import type { Employee } from "@/lib/types";
import { PageHeader, PriorityPill, ScoreBar } from "@/components/ui";

export default function EmployeeDetailPage() {
  const params = useParams<{ id: string }>();
  const [emp, setEmp] = useState<Employee | null>(null);

  useEffect(() => {
    api<Employee>(`/api/employees/${params.id}`).then(setEmp);
  }, [params.id]);

  if (!emp) return <div className="text-muted">Loading profile analysis…</div>;

  const radar = emp.skills.slice(0, 8).map((s) => ({ skill: s.name, level: s.level }));

  return (
    <div>
      <PageHeader
        kicker="Individual analysis"
        title={emp.name}
        subtitle={`${emp.currentTitle}${emp.currentEmployer ? ` · ${emp.currentEmployer}` : ""} · ${emp.yearsExperience} years · ${emp.location ?? "Location not specified"}`}
      />

      <div className="grid grid-cols-4 gap-4">
        {[
          ["Role readiness", `${emp.analysis.readinessScore}%`],
          ["Internal mobility", `${emp.analysis.mobilityScore}%`],
          ["Flight risk", emp.analysis.flightRisk],
          ["Target role", emp.analysis.recommendedTargetRole],
        ].map(([label, value]) => (
          <div key={label} className="kpi p-5">
            <div className="text-[11px] uppercase tracking-[0.16em] text-muted">{label}</div>
            <div className="mt-3 font-serif text-[26px] leading-tight">{value}</div>
          </div>
        ))}
      </div>

      <p className="panel mt-6 p-5 text-[14px] leading-relaxed text-muted">{emp.analysis.summary}</p>

      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="panel p-5">
          <h2 className="font-serif text-xl">Competency radar</h2>
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radar}>
                <PolarGrid stroke="#2a3854" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: "#8b9bb4", fontSize: 10 }} />
                <PolarRadiusAxis domain={[0, 5]} tick={false} axisLine={false} />
                <Radar dataKey="level" stroke="#c9a227" fill="#c9a227" fillOpacity={0.25} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="panel p-5">
          <h2 className="font-serif text-xl">Role-fit scores</h2>
          <div className="mt-4 space-y-4">
            {emp.analysis.roleFit.map((fit) => (
              <div key={fit.roleId}>
                <div className="mb-1 flex justify-between text-[13px]">
                  <span>{fit.role}</span>
                  <span className="text-muted">{fit.score}%</span>
                </div>
                <ScoreBar value={fit.score} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="panel p-5">
          <h2 className="font-serif text-xl">Skills inventory</h2>
          <div className="mt-4 divide-y divide-line">
            {emp.skills.map((skill) => (
              <div key={skill.name} className="py-3">
                <div className="flex items-center justify-between text-[13px]">
                  <span>{skill.name}</span>
                  <span className="text-gold">
                    {skill.level}/5 · {levelLabel(skill.level)}
                  </span>
                </div>
                <div className="mt-1 text-[12px] text-muted">{skill.evidence}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="panel p-5">
          <h2 className="font-serif text-xl">Personal TNA</h2>
          <div className="mt-4 space-y-4">
            {emp.analysis.tna.length ? (
              emp.analysis.tna.map((need) => (
                <div key={need.id} className="border border-line p-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[14px]">{need.skill}</div>
                    <PriorityPill priority={need.priority} />
                  </div>
                  <div className="mt-1 text-[12px] text-muted">{need.program}</div>
                  <div className="mt-2 text-[12px] text-muted">
                    {need.currentLevel} → {need.targetLevel} · {need.hours}h · {need.modality}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted">No mandatory gaps versus the target role.</p>
            )}
          </div>
        </div>
      </div>

      <div className="panel mt-6 p-5">
        <h2 className="font-serif text-xl">Career development plan</h2>
        <p className="mt-2 text-sm text-muted">
          Next role: {emp.analysis.careerPlan.nextRole} · Stretch: {emp.analysis.careerPlan.stretchRole}
        </p>
        <div className="mt-5 grid grid-cols-3 gap-4">
          {[
            ["12 months", emp.analysis.careerPlan.horizon12],
            ["24 months", emp.analysis.careerPlan.horizon24],
            ["36 months", emp.analysis.careerPlan.horizon36],
          ].map(([label, items]) => (
            <div key={String(label)}>
              <div className="text-[11px] uppercase tracking-[0.16em] text-gold">{String(label)}</div>
              <div className="mt-3 space-y-3">
                {(items as Employee["analysis"]["careerPlan"]["horizon12"]).map((m) => (
                  <div key={m.title}>
                    <div className="text-[14px]">{m.title}</div>
                    <div className="mt-1 text-[12px] text-muted">{m.outcome}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {emp.analysis.riskFlags.length ? (
        <div className="panel mt-6 p-5">
          <h2 className="font-serif text-xl">Risk flags</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted">
            {emp.analysis.riskFlags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
        <div className="panel p-5">
          <div className="text-[11px] uppercase tracking-[0.16em] text-muted">Education</div>
          <ul className="mt-3 space-y-2 text-muted">
            {emp.education.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
        <div className="panel p-5">
          <div className="text-[11px] uppercase tracking-[0.16em] text-muted">Certifications</div>
          <ul className="mt-3 space-y-2 text-muted">
            {emp.certifications.length ? emp.certifications.map((e) => <li key={e}>{e}</li>) : <li>None extracted</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
