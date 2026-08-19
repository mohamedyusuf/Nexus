import { programFor, ROLES, SENIORITY_RANK } from "./framework";
import type {
  AnalysisResult,
  CareerPlan,
  Priority,
  RoleFit,
  SkillScore,
  TrainingNeed,
} from "./types";
import type { ParsedCv } from "./parser";

function skillLevel(skills: SkillScore[], name: string): number {
  return skills.find((s) => s.name === name)?.level ?? 0;
}

function scoreRole(skills: SkillScore[], role = ROLES[0]): RoleFit {
  let earned = 0;
  let possible = 0;
  const gaps: string[] = [];
  const strengths: string[] = [];

  for (const req of role.required) {
    const have = skillLevel(skills, req.skill);
    possible += req.level;
    earned += Math.min(have, req.level);
    if (have < req.level) gaps.push(`${req.skill} (${have}/${req.level})`);
    else if (have >= req.level) strengths.push(req.skill);
  }

  return {
    roleId: role.id,
    role: role.title,
    department: role.department,
    score: possible ? Math.round((earned / possible) * 100) : 0,
    gaps,
    strengths,
  };
}

function priorityFor(gap: number): Priority {
  if (gap >= 3) return "Critical";
  if (gap === 2) return "High";
  if (gap === 1) return "Medium";
  return "Low";
}

function buildTna(skills: SkillScore[], target: RoleFit): TrainingNeed[] {
  const role = ROLES.find((r) => r.id === target.roleId) ?? ROLES[0];
  return role.required
    .map((req) => {
      const current = skillLevel(skills, req.skill);
      const gap = req.level - current;
      if (gap <= 0) return null;
      const program = programFor(req.skill);
      return {
        id: `${target.roleId}-${req.skill}`,
        skill: req.skill,
        category: skills.find((s) => s.name === req.skill)?.category ?? "Development",
        currentLevel: current,
        targetLevel: req.level,
        priority: priorityFor(gap),
        program: program.program,
        modality: program.modality,
        hours: program.hours,
        estimatedCostUsd: program.costUsd,
        rationale: `Current proficiency is ${current}/5 against a target of ${req.level}/5 for ${role.title}.`,
      } satisfies TrainingNeed;
    })
    .filter((item): item is TrainingNeed => Boolean(item))
    .sort((a, b) => ["Critical", "High", "Medium", "Low"].indexOf(a.priority) - ["Critical", "High", "Medium", "Low"].indexOf(b.priority));
}

function careerPlan(cv: ParsedCv, target: RoleFit, stretch: RoleFit): CareerPlan {
  const gaps = target.gaps.map((g) => g.split(" (")[0]);
  return {
    nextRole: target.role,
    stretchRole: stretch.role,
    horizon12: [
      {
        title: "Close critical competency gaps",
        outcome: `Reach role-ready proficiency in ${gaps.slice(0, 2).join(" and ") || "core role skills"}.`,
        skills: gaps.slice(0, 2),
      },
      {
        title: "Supervised delivery in current domain",
        outcome: `Lead or contribute to a production initiative aligned to ${cv.department}.`,
        skills: cv.skills.slice(0, 3).map((s) => s.name),
      },
    ],
    horizon24: [
      {
        title: `Transition toward ${target.role}`,
        outcome: "Own a workstream with measurable quality, risk, or customer KPIs.",
        skills: gaps.slice(2, 4),
      },
      {
        title: "Regulatory and banking-domain immersion",
        outcome: "Complete mandated compliance and product academies for bank mobility.",
        skills: ["AML / KYC", "Regulatory Compliance", "Digital Banking"],
      },
    ],
    horizon36: [
      {
        title: `Stretch toward ${stretch.role}`,
        outcome: "Build leadership, vendor, or specialist depth required for the next band.",
        skills: stretch.gaps.slice(0, 3).map((g) => g.split(" (")[0]),
      },
    ],
  };
}

export function analyzeParsedCv(cv: ParsedCv): AnalysisResult {
  const fits = ROLES.map((role) => scoreRole(cv.skills, role)).sort((a, b) => b.score - a.score);
  const preferred = fits.find((f) => f.department === cv.department) ?? fits[0];
  const target = preferred.score >= (fits[0]?.score ?? 0) - 8 ? preferred : fits[0];
  const stretch =
    fits.find(
      (f) =>
        f.roleId !== target.roleId &&
        SENIORITY_RANK[ROLES.find((r) => r.id === f.roleId)?.minSeniority ?? "Junior"] >
          SENIORITY_RANK[cv.seniority],
    ) ?? fits[1] ?? target;

  const tna = buildTna(cv.skills, target);
  const readiness = target.score;
  const mobilityScore = Math.round(fits.slice(0, 4).reduce((s, f) => s + f.score, 0) / 4);
  const critical = tna.filter((t) => t.priority === "Critical").length;

  const flightRisk: AnalysisResult["flightRisk"] =
    cv.seniority === "Junior" && readiness < 55
      ? "Moderate"
      : cv.yearsExperience >= 10 && critical >= 2
        ? "High"
        : "Low";

  const strengths = [...new Set(fits.flatMap((f) => f.strengths))].slice(0, 6);
  const developmentAreas = tna.slice(0, 5).map((t) => t.skill);

  return {
    summary: `${cv.name} is a ${cv.seniority.toLowerCase()} ${cv.currentTitle.toLowerCase()} with ${cv.yearsExperience} years of experience. Best current fit is ${target.role} at ${target.score}% readiness. ${tna.length ? `${tna.length} structured training actions are required to close the role gap.` : "The profile is role-ready with only stretch development remaining."}`,
    strengths: strengths.length ? strengths : cv.skills.slice(0, 4).map((s) => s.name),
    developmentAreas: developmentAreas.length ? developmentAreas : ["Banking domain immersion"],
    roleFit: fits.slice(0, 6),
    recommendedTargetRole: target.role,
    tna,
    careerPlan: careerPlan(cv, target, stretch),
    riskFlags: [
      ...(critical ? [`${critical} critical competency gap${critical === 1 ? "" : "s"} versus ${target.role}`] : []),
      ...(cv.skills.some((s) => s.name === "AML / KYC") ? [] : ["No evidenced AML/KYC competence — mandatory for customer-facing mobility"]),
      ...(cv.yearsExperience < 2 ? ["Limited tenure — pair with structured onboarding and a named mentor"] : []),
    ],
    readinessScore: readiness,
    mobilityScore,
    flightRisk,
  };
}
