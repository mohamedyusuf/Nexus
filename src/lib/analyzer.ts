import { programFor, ROLES, SENIORITY_RANK, SKILL_TAXONOMY, type RoleDef } from "./framework";
import { isMissingField } from "./nexus-field-values";
import type {
  AnalysisResult,
  CareerPlan,
  Department,
  Priority,
  RoleFit,
  Seniority,
  SkillScore,
  TrainingNeed,
} from "./types";
import type { ParsedCv } from "./parser";

const TITLE_STOP = new Set([
  "and", "the", "for", "bank", "banking", "officer", "senior", "junior", "assistant", "specialist",
]);

const RELATED_DEPARTMENTS: Partial<Record<Department, Department[]>> = {
  "Digital Banking": ["Information Technology", "Quality Assurance", "Operations & Payments"],
  "Information Technology": ["Digital Banking", "Quality Assurance", "Cybersecurity", "Data & Analytics"],
  "Quality Assurance": ["Information Technology", "Digital Banking"],
  "Operations & Payments": ["Retail Banking", "Corporate & SME Banking", "Finance & Accounting"],
  "Retail Banking": ["Corporate & SME Banking", "Operations & Payments"],
  "Corporate & SME Banking": ["Retail Banking", "Credit Risk"],
  "Credit Risk": ["Finance & Accounting", "Internal Audit"],
  "Compliance & AML": ["Internal Audit", "Legal"],
  "Finance & Accounting": ["Credit Risk", "Internal Audit", "Treasury & Markets"],
  "Treasury & Markets": ["Finance & Accounting", "Credit Risk"],
  "Cybersecurity": ["Information Technology", "Compliance & AML"],
  "Data & Analytics": ["Information Technology", "Credit Risk", "Finance & Accounting"],
};

const TITLE_SKILL_HINTS: { match: RegExp; skills: { name: string; level: number }[] }[] = [
  { match: /quality|qa\b|test engineer|tester|qc\b/i, skills: [
    { name: "Manual Testing", level: 4 }, { name: "Defect Management", level: 3 }, { name: "ISTQB Methodologies", level: 3 },
  ]},
  { match: /automation|selenium|cypress|robot framework/i, skills: [{ name: "Test Automation", level: 4 }] },
  { match: /credit|underwriter|lending/i, skills: [{ name: "Credit Analysis", level: 4 }, { name: "Credit Underwriting", level: 3 }] },
  { match: /aml|kyc|compliance|cdd/i, skills: [{ name: "AML / KYC", level: 4 }, { name: "Regulatory Compliance", level: 3 }] },
  { match: /accountant|accounting|finance analyst/i, skills: [{ name: "Accounting / IFRS", level: 4 }] },
  { match: /personal banker|relationship|retail|branch|call center/i, skills: [
    { name: "Retail Banking Products", level: 4 }, { name: "Customer Service", level: 4 },
  ]},
  { match: /treasury|liquidity|alm/i, skills: [{ name: "Treasury Operations", level: 4 }, { name: "ALM / Liquidity", level: 3 }] },
  { match: /data analyst|business intelligence|analytics|mi analyst/i, skills: [
    { name: "Data Analysis", level: 4 }, { name: "SQL / Databases", level: 3 },
  ]},
  { match: /cyber|information security|infosec/i, skills: [
    { name: "Cybersecurity Fundamentals", level: 4 }, { name: "Security Testing", level: 3 },
  ]},
  { match: /devops|platform engineer|software engineer|developer/i, skills: [
    { name: "CI/CD & DevOps", level: 3 }, { name: "Git / Version Control", level: 3 },
  ]},
  { match: /head of|director|team lead|lead\b|manager/i, skills: [{ name: "Leadership", level: 4 }] },
  { match: /cards|portfolio|payments/i, skills: [{ name: "Payments & Cards", level: 3 }] },
  { match: /hr specialist|human resources/i, skills: [{ name: "Communication", level: 4 }, { name: "People Management", level: 3 }] },
];

const CERT_SKILL_HINTS: { match: RegExp; skill: string; level: number }[] = [
  { match: /istqb|ctfl|ct-mat|testing/i, skill: "ISTQB Methodologies", level: 4 },
  { match: /aml|kyc|cams|anti[- ]money/i, skill: "AML / KYC", level: 4 },
  { match: /cisi|cma|cfa|credit/i, skill: "Credit Analysis", level: 3 },
  { match: /pmp|prince2|agile|scrum|safe/i, skill: "Agile Delivery", level: 3 },
  { match: /cisa|cissp|security/i, skill: "Cybersecurity Fundamentals", level: 3 },
  { match: /sql|oracle|database/i, skill: "SQL / Databases", level: 3 },
  { match: /ifrs|accounting|cpa/i, skill: "Accounting / IFRS", level: 3 },
  { match: /ebi|banking institute|fra|regulatory/i, skill: "Regulatory Compliance", level: 3 },
  { match: /selenium|cypress|automation/i, skill: "Test Automation", level: 3 },
  { match: /python|data/i, skill: "Python", level: 3 },
];

function skillLevel(skills: SkillScore[], name: string): number {
  return skills.find((s) => s.name === name)?.level ?? 0;
}

function skillCategory(name: string) {
  return SKILL_TAXONOMY.find((s) => s.name === name)?.category ?? "Development";
}

function mergeSkillScores(...lists: SkillScore[][]): SkillScore[] {
  const map = new Map<string, SkillScore>();
  for (const list of lists) {
    for (const skill of list) {
      const existing = map.get(skill.name);
      if (!existing || skill.level > existing.level) {
        map.set(skill.name, skill);
      } else if (existing && skill.source === "extracted" && skill.level >= existing.level) {
        map.set(skill.name, skill);
      }
    }
  }
  return [...map.values()].sort((a, b) => b.level - a.level);
}

function inferSkillsFromTitle(title: string, department: Department): SkillScore[] {
  const skills: SkillScore[] = [];
  const haystack = title;
  for (const hint of TITLE_SKILL_HINTS) {
    if (!hint.match.test(haystack)) continue;
    for (const item of hint.skills) {
      skills.push({
        name: item.name,
        category: skillCategory(item.name),
        level: item.level,
        evidence: `Inferred from current title (${title}).`,
        source: "inferred",
      });
    }
  }

  const deptRole = ROLES.find((role) => role.department === department);
  for (const req of deptRole?.required ?? []) {
    skills.push({
      name: req.skill,
      category: skillCategory(req.skill),
      level: Math.max(2, req.level - 1),
      evidence: `Department baseline (${department}).`,
      source: "inferred",
    });
  }
  return skills;
}

function inferSkillsFromCertifications(certifications: string[]): SkillScore[] {
  const skills: SkillScore[] = [];
  const blob = certifications.join(" ").toLowerCase();
  for (const hint of CERT_SKILL_HINTS) {
    if (!hint.match.test(blob)) continue;
    skills.push({
      name: hint.skill,
      category: skillCategory(hint.skill),
      level: hint.level,
      evidence: "Inferred from certifications/training.",
      source: "inferred",
    });
  }
  return skills;
}

function inferSkillsFromSeniority(seniority: Seniority, years: number): SkillScore[] {
  const skills: SkillScore[] = [];
  const leadershipLevel = { Junior: 1, Mid: 2, Senior: 3, Lead: 4, Head: 5, Executive: 5 }[seniority];
  if (leadershipLevel >= 3) {
    skills.push({
      name: "Leadership",
      category: "Leadership",
      level: leadershipLevel,
      evidence: `Inferred from ${seniority.toLowerCase()} band.`,
      source: "inferred",
    });
  }
  if (years >= 8) {
    skills.push({
      name: "Stakeholder Management",
      category: "Leadership",
      level: Math.min(5, 2 + Math.floor(years / 6)),
      evidence: `Inferred from ${years} years of experience.`,
      source: "inferred",
    });
  }
  if (years >= 3) {
    skills.push({
      name: "Communication",
      category: "Soft Skills",
      level: Math.min(5, 2 + Math.floor(years / 4)),
      evidence: `Inferred from professional tenure.`,
      source: "inferred",
    });
  }
  return skills;
}

export function enrichSkills(cv: ParsedCv): SkillScore[] {
  return mergeSkillScores(
    cv.skills,
    inferSkillsFromTitle(cv.currentTitle, cv.department),
    inferSkillsFromCertifications(cv.certifications),
    inferSkillsFromSeniority(cv.seniority, cv.yearsExperience),
  );
}

export function prepareAnalysisProfile(cv: ParsedCv): ParsedCv {
  return { ...cv, skills: enrichSkills(cv) };
}

function titleTokens(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2 && !TITLE_STOP.has(token));
}

function titleOverlap(currentTitle: string, roleTitle: string): number {
  const current = new Set(titleTokens(currentTitle));
  const role = titleTokens(roleTitle);
  if (!current.size || !role.length) return 0;
  const overlap = role.filter((token) => current.has(token)).length;
  return Math.min(18, Math.round((overlap / role.length) * 20));
}

function departmentsRelated(a: Department, b: Department) {
  if (a === b) return true;
  return RELATED_DEPARTMENTS[a]?.includes(b) || RELATED_DEPARTMENTS[b]?.includes(a);
}

function scoreRole(cv: ParsedCv, role: RoleDef): RoleFit {
  const skills = cv.skills;
  let earned = 0;
  let possible = 0;
  const gaps: string[] = [];
  const strengths: string[] = [];

  for (const req of role.required) {
    const have = skillLevel(skills, req.skill);
    possible += req.level;
    earned += Math.min(have, req.level);
    if (have < req.level) gaps.push(`${req.skill} (${have}/${req.level})`);
    else strengths.push(req.skill);
  }

  let score = possible ? Math.round((earned / possible) * 100) : 0;

  if (cv.department === role.department) score += 14;
  else if (departmentsRelated(cv.department, role.department)) score += 6;

  score += titleOverlap(cv.currentTitle, role.title);

  const seniorityRank = SENIORITY_RANK[cv.seniority];
  const minRank = SENIORITY_RANK[role.minSeniority];
  if (seniorityRank >= minRank) score += 6;
  else score -= Math.min(18, (minRank - seniorityRank) * 7);

  const yearsBoost =
    cv.yearsExperience >= 12 && ["Head", "Executive"].includes(role.minSeniority)
      ? 4
      : cv.yearsExperience >= 6 && ["Lead", "Senior"].includes(role.minSeniority)
        ? 3
        : cv.yearsExperience >= 2
          ? 1
          : 0;
  score += yearsBoost;

  if (cv.extraction?.position && !isMissingField(cv.extraction.position)) {
    score += Math.min(8, Math.round(titleOverlap(cv.extraction.position, role.title) / 2));
  }

  score = Math.max(8, Math.min(98, score));

  return {
    roleId: role.id,
    role: role.title,
    department: role.department,
    score,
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
  const profile = prepareAnalysisProfile(cv);
  const fits = ROLES.map((role) => scoreRole(profile, role)).sort((a, b) => b.score - a.score);
  const preferred = fits.find((f) => f.department === profile.department) ?? fits[0];
  const target = preferred.score >= (fits[0]?.score ?? 0) - 10 ? preferred : fits[0];
  const stretch =
    fits.find(
      (f) =>
        f.roleId !== target.roleId &&
        SENIORITY_RANK[ROLES.find((r) => r.id === f.roleId)?.minSeniority ?? "Junior"] >
          SENIORITY_RANK[profile.seniority],
    ) ?? fits[1] ?? target;

  const tna = buildTna(profile.skills, target);
  const readiness = target.score;
  const mobilityScore = Math.round(fits.slice(0, 5).reduce((s, f) => s + f.score, 0) / 5);
  const critical = tna.filter((t) => t.priority === "Critical").length;

  const flightRisk: AnalysisResult["flightRisk"] =
    profile.seniority === "Junior" && readiness < 55
      ? "Moderate"
      : profile.yearsExperience >= 10 && critical >= 2
        ? "High"
        : "Low";

  const strengths = [...new Set(fits.flatMap((f) => f.strengths))].slice(0, 6);
  const developmentAreas = tna.slice(0, 5).map((t) => t.skill);

  return {
    summary: `${profile.name} is a ${profile.seniority.toLowerCase()} ${profile.currentTitle.toLowerCase()} with ${profile.yearsExperience} years of experience. Best current fit is ${target.role} at ${target.score}% readiness. ${tna.length ? `${tna.length} structured training actions are required to close the role gap.` : "The profile is role-ready with only stretch development remaining."}`,
    strengths: strengths.length ? strengths : profile.skills.slice(0, 4).map((s) => s.name),
    developmentAreas: developmentAreas.length ? developmentAreas : ["Banking domain immersion"],
    roleFit: fits.slice(0, 8),
    recommendedTargetRole: target.role,
    tna,
    careerPlan: careerPlan(profile, target, stretch),
    riskFlags: [
      ...(critical ? [`${critical} critical competency gap${critical === 1 ? "" : "s"} versus ${target.role}`] : []),
      ...(profile.skills.some((s) => s.name === "AML / KYC") ? [] : ["No evidenced AML/KYC competence — mandatory for customer-facing mobility"]),
      ...(profile.yearsExperience < 2 ? ["Limited tenure — pair with structured onboarding and a named mentor"] : []),
    ],
    readinessScore: readiness,
    mobilityScore,
    flightRisk,
  };
}
