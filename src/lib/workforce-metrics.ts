import { ROLES } from "./framework";
import { DEPARTMENTS, type Employee, type UploadJob } from "./types";

export function computeWorkforceStats(employees: Employee[], jobs: UploadJob[] = []) {
  const byDepartment = DEPARTMENTS.map((department) => {
    const people = employees.filter((employee) => employee.department === department);
    return {
      department,
      headcount: people.length,
      avgReadiness: people.length
        ? Math.round(people.reduce((sum, employee) => sum + employee.analysis.readinessScore, 0) / people.length)
        : 0,
      critical: people.filter((employee) => employee.analysis.tna.some((need) => need.priority === "Critical")).length,
    };
  }).filter((row) => row.headcount);

  const priorityCounts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  const programDemand = new Map<string, number>();
  for (const employee of employees) {
    for (const need of employee.analysis.tna) {
      priorityCounts[need.priority] += 1;
      programDemand.set(need.program, (programDemand.get(need.program) ?? 0) + 1);
    }
  }

  return {
    total: employees.length,
    uploaded: employees.filter((employee) => employee.source === "upload" || employee.source === "known-cv").length,
    avgReadiness: employees.length
      ? Math.round(employees.reduce((sum, employee) => sum + employee.analysis.readinessScore, 0) / employees.length)
      : 0,
    avgMobility: employees.length
      ? Math.round(employees.reduce((sum, employee) => sum + employee.analysis.mobilityScore, 0) / employees.length)
      : 0,
    criticalPeople: employees.filter((employee) => employee.analysis.tna.some((need) => need.priority === "Critical")).length,
    highFlight: employees.filter((employee) => employee.analysis.flightRisk === "High").length,
    trainingBudget: employees.reduce(
      (sum, employee) => sum + employee.analysis.tna.slice(0, 3).reduce((total, need) => total + need.estimatedCostUsd, 0),
      0,
    ),
    byDepartment,
    priorityCounts,
    topPrograms: [...programDemand.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, seats]) => ({ name, seats })),
    jobs: jobs.slice(0, 20),
  };
}

export function computeTnaReport(employees: Employee[]) {
  const items = employees.flatMap((employee) =>
    employee.analysis.tna.map((need) => ({
      employeeId: employee.id,
      employee: employee.name,
      department: employee.department,
      seniority: employee.seniority,
      title: employee.currentTitle,
      ...need,
    })),
  );

  const byPriority = {
    Critical: items.filter((item) => item.priority === "Critical").length,
    High: items.filter((item) => item.priority === "High").length,
    Medium: items.filter((item) => item.priority === "Medium").length,
    Low: items.filter((item) => item.priority === "Low").length,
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

  return {
    totalNeeds: items.length,
    byPriority,
    byProgram,
    items: items.slice(0, 400),
  };
}

export function computeGapMatrix(employees: Employee[]) {
  const matrix = ROLES.map((role) => {
    const fits = employees.map((employee) => employee.analysis.roleFit.find((fit) => fit.roleId === role.id)?.score ?? 0);
    const ready = fits.filter((score) => score >= 75).length;
    const developing = fits.filter((score) => score >= 50 && score < 75).length;
    const gap = fits.filter((score) => score < 50).length;
    return {
      roleId: role.id,
      role: role.title,
      department: role.department,
      avgFit: fits.length ? Math.round(fits.reduce((sum, score) => sum + score, 0) / fits.length) : 0,
      ready,
      developing,
      gap,
      required: role.required,
    };
  });

  return { matrix };
}
