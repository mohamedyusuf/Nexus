import { NextResponse } from "next/server";
import { refreshEmployeeAnalysis } from "@/lib/cv-analysis";
import { listEmployees } from "@/lib/store";

export async function GET() {
  const employees = (await listEmployees()).map(refreshEmployeeAnalysis);
  const items = employees.flatMap((emp) =>
    emp.analysis.tna.map((need) => ({
      employeeId: emp.id,
      employee: emp.name,
      department: emp.department,
      seniority: emp.seniority,
      title: emp.currentTitle,
      ...need,
    })),
  );

  const byPriority = {
    Critical: items.filter((i) => i.priority === "Critical").length,
    High: items.filter((i) => i.priority === "High").length,
    Medium: items.filter((i) => i.priority === "Medium").length,
    Low: items.filter((i) => i.priority === "Low").length,
  };

  const byProgram = Object.values(
    items.reduce<Record<string, { program: string; seats: number; hours: number; costUsd: number; skill: string }>>(
      (acc, item) => {
        const current = acc[item.program] ?? {
          program: item.program,
          seats: 0,
          hours: item.hours,
          costUsd: 0,
          skill: item.skill,
        };
        current.seats += 1;
        current.costUsd += item.estimatedCostUsd;
        acc[item.program] = current;
        return acc;
      },
      {},
    ),
  ).sort((a, b) => b.seats - a.seats);

  return NextResponse.json({
    totalNeeds: items.length,
    byPriority,
    byProgram,
    items: items.slice(0, 400),
  });
}
