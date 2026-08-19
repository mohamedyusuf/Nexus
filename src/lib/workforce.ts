import { ROLES, SKILL_TAXONOMY } from "./framework";
import { analyzeParsedCv } from "./analyzer";
import { buildExtraction } from "./extraction";
import type { ParsedCv } from "./parser";
import type { Department, Employee, Seniority, SkillScore } from "./types";
import { uid } from "./store";

const FIRST = [
  "Ahmed", "Fatma", "Youssef", "Nour", "Hassan", "Layla", "Karim", "Salma", "Omar", "Hana",
  "Mahmoud", "Aya", "Mostafa", "Mariam", "Tarek", "Dina", "Ali", "Heba", "Ibrahim", "Sara",
  "Khaled", "Rana", "Amr", "Yasmin", "Sherif", "Nada", "Walid", "Farida", "Hossam", "Lina",
];

const LAST = [
  "Hassan", "Ibrahim", "Farouk", "Mansour", "Saleh", "Nassar", "Radwan", "Fouad", "Zaki",
  "El-Sayed", "Mostafa", "Kamal", "Sherif", "Adel", "Hegazy", "Saad", "Lotfy", "Refaat",
];

const DEPT_WEIGHTS: { department: Department; weight: number }[] = [
  { department: "Retail Banking", weight: 22 },
  { department: "Operations & Payments", weight: 12 },
  { department: "Corporate & SME Banking", weight: 9 },
  { department: "Credit Risk", weight: 8 },
  { department: "Information Technology", weight: 8 },
  { department: "Digital Banking", weight: 7 },
  { department: "Compliance & AML", weight: 6 },
  { department: "Quality Assurance", weight: 5 },
  { department: "Finance & Accounting", weight: 5 },
  { department: "Human Resources", weight: 4 },
  { department: "Treasury & Markets", weight: 4 },
  { department: "Data & Analytics", weight: 3 },
  { department: "Cybersecurity", weight: 3 },
  { department: "Internal Audit", weight: 3 },
  { department: "Legal", weight: 1 },
];

const SENIORITY_WEIGHTS: { seniority: Seniority; weight: number }[] = [
  { seniority: "Junior", weight: 28 },
  { seniority: "Mid", weight: 34 },
  { seniority: "Senior", weight: 22 },
  { seniority: "Lead", weight: 10 },
  { seniority: "Head", weight: 5 },
  { seniority: "Executive", weight: 1 },
];

function pickWeighted<T extends { weight: number }>(items: T[], rnd: () => number): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let roll = rnd() * total;
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function titleFor(department: Department, seniority: Seniority): string {
  const band = {
    Junior: "Officer",
    Mid: "Analyst",
    Senior: "Senior Specialist",
    Lead: "Team Lead",
    Head: "Head of",
    Executive: "Director of",
  }[seniority];
  if (seniority === "Head" || seniority === "Executive") return `${band} ${department}`;
  return `${department} ${band}`;
}

function skillsFor(department: Department, seniority: Seniority, rnd: () => number): SkillScore[] {
  const role = ROLES.find((r) => r.department === department);
  const baseLevel = { Junior: 2, Mid: 3, Senior: 3, Lead: 4, Head: 4, Executive: 4 }[seniority];
  const names = new Set<string>();
  role?.required.forEach((r) => names.add(r.skill));
  while (names.size < 8) {
    names.add(SKILL_TAXONOMY[Math.floor(rnd() * SKILL_TAXONOMY.length)].name);
  }
  return [...names].map((name) => {
    const def = SKILL_TAXONOMY.find((s) => s.name === name)!;
    const jitter = Math.floor(rnd() * 3) - 1;
    return {
      name,
      category: def.category,
      level: Math.min(5, Math.max(1, baseLevel + jitter)),
      evidence: `Inferred from ${department} workforce model.`,
      source: "inferred" as const,
    };
  });
}

export function generateWorkforce(count: number, seed = 42): Employee[] {
  const rnd = mulberry32(seed);
  const now = new Date().toISOString();
  const employees: Employee[] = [];

  for (let i = 0; i < count; i++) {
    const department = pickWeighted(DEPT_WEIGHTS, rnd).department;
    const seniority = pickWeighted(SENIORITY_WEIGHTS, rnd).seniority;
    const first = FIRST[Math.floor(rnd() * FIRST.length)];
    const last = LAST[Math.floor(rnd() * LAST.length)];
    const years =
      { Junior: 2, Mid: 6, Senior: 10, Lead: 13, Head: 18, Executive: 22 }[seniority] +
      Math.floor(rnd() * 3);
    const parsed: ParsedCv = {
      name: `${first} ${last}`,
      email: `${first}.${last}${i}@bank.local`.toLowerCase(),
      location: rnd() > 0.3 ? "Cairo, Egypt" : "Giza, Egypt",
      currentTitle: titleFor(department, seniority),
      currentEmployer: "Meridian Commercial Bank",
      department,
      seniority,
      yearsExperience: years,
      education: ["Bachelor's degree — Egyptian university"],
      certifications: rnd() > 0.6 ? ["Internal Banking Academy — Foundation"] : [],
      languages: ["Arabic", "English"],
      skills: skillsFor(department, seniority, rnd),
    };
    employees.push({
      id: uid("emp"),
      source: "demo",
      name: parsed.name,
      email: parsed.email,
      location: parsed.location,
      currentTitle: parsed.currentTitle,
      currentEmployer: parsed.currentEmployer,
      department,
      seniority,
      yearsExperience: years,
      education: parsed.education,
      certifications: parsed.certifications,
      languages: parsed.languages,
      rawText: `${parsed.name} ${parsed.currentTitle} ${department}`,
      skills: parsed.skills,
      analysis: analyzeParsedCv(parsed),
      extraction: buildExtraction({
        name: parsed.name,
        currentTitle: parsed.currentTitle,
        currentEmployer: parsed.currentEmployer,
        department: parsed.department,
        yearsExperience: years,
        certifications: parsed.certifications,
        rawText: `${parsed.name} ${parsed.currentTitle} ${parsed.currentEmployer} ${department} ${parsed.certifications.join("; ")}`,
      }),
      createdAt: now,
      updatedAt: now,
    });
  }

  return employees;
}
