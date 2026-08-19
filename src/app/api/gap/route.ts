import { NextResponse } from "next/server";
import { refreshEmployeeAnalysis } from "@/lib/cv-analysis";
import { ROLES } from "@/lib/framework";
import { listEmployees } from "@/lib/store";

export async function GET() {
  const employees = (await listEmployees()).map(refreshEmployeeAnalysis);
  const matrix = ROLES.map((role) => {
    const fits = employees.map((e) => e.analysis.roleFit.find((f) => f.roleId === role.id)?.score ?? 0);
    const ready = fits.filter((s) => s >= 75).length;
    const developing = fits.filter((s) => s >= 50 && s < 75).length;
    const gap = fits.filter((s) => s < 50).length;
    return {
      roleId: role.id,
      role: role.title,
      department: role.department,
      avgFit: fits.length ? Math.round(fits.reduce((s, n) => s + n, 0) / fits.length) : 0,
      ready,
      developing,
      gap,
      required: role.required,
    };
  });

  return NextResponse.json({ matrix });
}
