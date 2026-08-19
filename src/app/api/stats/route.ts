import { NextResponse } from "next/server";
import { refreshEmployeeAnalysis } from "@/lib/cv-analysis";
import { listEmployees, readStore } from "@/lib/store";
import { DEPARTMENTS } from "@/lib/types";

export async function GET() {
  const employees = (await listEmployees()).map(refreshEmployeeAnalysis);
  const store = await readStore();
  const jobs = store.jobs.slice(0, 20);
  const byDepartment = DEPARTMENTS.map((department) => {
    const people = employees.filter((e) => e.department === department);
    return {
      department,
      headcount: people.length,
      avgReadiness: people.length
        ? Math.round(people.reduce((s, e) => s + e.analysis.readinessScore, 0) / people.length)
        : 0,
      critical: people.filter((e) => e.analysis.tna.some((t) => t.priority === "Critical")).length,
    };
  }).filter((d) => d.headcount);

  const priorityCounts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  const programDemand = new Map<string, number>();
  for (const emp of employees) {
    for (const need of emp.analysis.tna) {
      priorityCounts[need.priority] += 1;
      programDemand.set(need.program, (programDemand.get(need.program) ?? 0) + 1);
    }
  }

  return NextResponse.json({
    total: employees.length,
    uploaded: employees.filter((e) => e.source === "upload" || e.source === "known-cv").length,
    avgReadiness: employees.length
      ? Math.round(employees.reduce((s, e) => s + e.analysis.readinessScore, 0) / employees.length)
      : 0,
    avgMobility: employees.length
      ? Math.round(employees.reduce((s, e) => s + e.analysis.mobilityScore, 0) / employees.length)
      : 0,
    criticalPeople: employees.filter((e) => e.analysis.tna.some((t) => t.priority === "Critical")).length,
    highFlight: employees.filter((e) => e.analysis.flightRisk === "High").length,
    trainingBudget: employees.reduce(
      (s, e) => s + e.analysis.tna.slice(0, 3).reduce((n, t) => n + t.estimatedCostUsd, 0),
      0,
    ),
    byDepartment,
    priorityCounts,
    topPrograms: [...programDemand.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, seats]) => ({ name, seats })),
    jobs,
  });
}
