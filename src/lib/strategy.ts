import { DEPARTMENTS } from "./types";
import type { BankStrategy, Employee } from "./types";
import { saveStrategy } from "./store";

export async function buildStrategy(employees: Employee[]): Promise<BankStrategy> {
  const workforceSize = employees.length;
  const avgReadiness = workforceSize
    ? Math.round(employees.reduce((s, e) => s + e.analysis.readinessScore, 0) / workforceSize)
    : 0;

  const gapMap = new Map<string, { skill: string; category: string; demand: number; supply: number }>();
  for (const emp of employees) {
    for (const need of emp.analysis.tna) {
      const key = need.skill;
      const current = gapMap.get(key) ?? {
        skill: need.skill,
        category: need.category,
        demand: 0,
        supply: 0,
      };
      current.demand += 1;
      current.supply += need.currentLevel / Math.max(need.targetLevel, 1);
      gapMap.set(key, current);
    }
  }

  const skillHeatmap = [...gapMap.values()]
    .map((row) => ({
      ...row,
      supply: Math.round((row.supply / Math.max(row.demand, 1)) * 100),
      gap: Math.round(100 - (row.supply / Math.max(row.demand, 1)) * 100),
    }))
    .sort((a, b) => b.gap * b.demand - a.gap * a.demand)
    .slice(0, 14);

  const departmentReadiness = DEPARTMENTS.map((department) => {
    const people = employees.filter((e) => e.department === department);
    const topGap =
      people
        .flatMap((e) => e.analysis.tna)
        .sort((a, b) => ["Critical", "High", "Medium", "Low"].indexOf(a.priority) - ["Critical", "High", "Medium", "Low"].indexOf(b.priority))[0]
        ?.skill ?? "—";
    return {
      department,
      headcount: people.length,
      avgReadiness: people.length
        ? Math.round(people.reduce((s, e) => s + e.analysis.readinessScore, 0) / people.length)
        : 0,
      topGap,
      criticalRoles: people.filter((e) => e.analysis.tna.some((t) => t.priority === "Critical")).length,
    };
  }).filter((d) => d.headcount > 0);

  const criticalGapCount = employees.filter((e) =>
    e.analysis.tna.some((t) => t.priority === "Critical"),
  ).length;

  const estimatedAnnualTrainingBudgetUsd = employees.reduce((sum, emp) => {
    return sum + emp.analysis.tna.slice(0, 3).reduce((s, t) => s + t.estimatedCostUsd, 0);
  }, 0);

  const academyPrograms = [
    {
      name: "Mandatory Compliance Refresh",
      audience: "All customer-facing and operations staff",
      seats: Math.max(40, Math.round(workforceSize * 0.55)),
      hours: 16,
      costUsd: Math.round(workforceSize * 0.55 * 280),
      skills: ["AML / KYC", "Sanctions Screening", "Regulatory Compliance"],
    },
    {
      name: "Digital Quality & Automation Academy",
      audience: "QA, Digital Banking, and IT squads",
      seats: Math.max(20, employees.filter((e) => ["Quality Assurance", "Digital Banking", "Information Technology"].includes(e.department)).length),
      hours: 40,
      costUsd: 1200 * Math.max(20, employees.filter((e) => ["Quality Assurance", "Digital Banking"].includes(e.department)).length),
      skills: ["Test Automation", "API Testing", "Release Governance"],
    },
    {
      name: "Credit & IFRS 9 Professional Pathway",
      audience: "Credit Risk and Finance",
      seats: employees.filter((e) => ["Credit Risk", "Finance & Accounting"].includes(e.department)).length,
      hours: 32,
      costUsd: 1100 * Math.max(8, employees.filter((e) => e.department === "Credit Risk").length),
      skills: ["Credit Analysis", "IFRS 9 / Expected Credit Loss", "Accounting / IFRS"],
    },
    {
      name: "AI Assurance for Banking Services",
      audience: "Digital, QA, Risk, and Compliance leads",
      seats: Math.max(12, Math.round(workforceSize * 0.04)),
      hours: 16,
      costUsd: 950 * Math.max(12, Math.round(workforceSize * 0.04)),
      skills: ["AI / GenAI Quality", "Risk Management", "Cybersecurity Fundamentals"],
    },
    {
      name: "Leadership Bench Programme",
      audience: "Senior, Lead, and Head populations",
      seats: employees.filter((e) => ["Senior", "Lead", "Head", "Executive"].includes(e.seniority)).length,
      hours: 24,
      costUsd: 1400 * Math.max(10, employees.filter((e) => ["Lead", "Head"].includes(e.seniority)).length),
      skills: ["Leadership", "People Management", "Strategic Planning"],
    },
  ];

  const strategy: BankStrategy = {
    generatedAt: new Date().toISOString(),
    workforceSize,
    avgReadiness,
    criticalGapCount,
    estimatedAnnualTrainingBudgetUsd,
    projectedRoiMultiple: 3.4,
    executiveSummary: `Across ${workforceSize.toLocaleString()} analysed profiles, average role readiness is ${avgReadiness}%. ${criticalGapCount.toLocaleString()} employees have at least one critical competency gap versus their target role. Priority investment should concentrate on compliance coverage, digital quality engineering, and credit-risk depth — the three constraints most likely to slow transformation and attract supervisory attention. A structured academy model with ${academyPrograms.reduce((s, p) => s + p.seats, 0).toLocaleString()} training seats is recommended, at an indicative annual investment of $${Math.round(estimatedAnnualTrainingBudgetUsd).toLocaleString()}.`,
    strategicPriorities: [
      {
        title: "Close mandatory compliance gaps bank-wide",
        rationale: "AML/KYC and sanctions competence is uneven outside Compliance, creating mobility and conduct risk.",
        impact: "Reduces regulatory findings and unlocks internal mobility into customer-facing roles.",
        horizon: "0–6 months",
      },
      {
        title: "Industrialise digital quality and release governance",
        rationale: "Digital squads vary widely in automation, API, and performance engineering maturity.",
        impact: "Protects mobile/omnichannel launches and shortens change-the-bank cycle time.",
        horizon: "0–12 months",
      },
      {
        title: "Rebuild the credit and IFRS 9 bench",
        rationale: "Credit analysis depth is thinner than portfolio growth requires.",
        impact: "Improves underwriting quality and expected-credit-loss governance.",
        horizon: "6–18 months",
      },
      {
        title: "Stand up AI assurance before scale-out",
        rationale: "GenAI initiatives are outpacing model-validation and ethics capability.",
        impact: "Enables safe deployment of copilots and decisioning models.",
        horizon: "6–12 months",
      },
    ],
    academyPrograms,
    quarterlyRoadmap: [
      { quarter: "Q1", focus: "Regulatory baseline", programs: ["Mandatory Compliance Refresh", "Sanctions screening drills"], kpi: "95% customer-facing staff certified" },
      { quarter: "Q2", focus: "Digital quality industrialisation", programs: ["Digital Quality & Automation Academy"], kpi: "60% automation coverage on priority journeys" },
      { quarter: "Q3", focus: "Credit & risk depth", programs: ["Credit & IFRS 9 Professional Pathway"], kpi: "All credit analysts at target proficiency ≥ 4/5" },
      { quarter: "Q4", focus: "Leadership and AI assurance", programs: ["Leadership Bench Programme", "AI Assurance for Banking Services"], kpi: "Named successors for 80% of Head roles" },
    ],
    departmentReadiness,
    skillHeatmap,
  };

  return saveStrategy(strategy);
}
