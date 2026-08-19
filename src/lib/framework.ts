import type { Department, Modality, Seniority } from "./types";

export interface SkillDef {
  name: string;
  aliases: string[];
  category: string;
}

export interface RoleDef {
  id: string;
  title: string;
  department: Department;
  minSeniority: Seniority;
  required: { skill: string; level: number }[];
}

export interface ProgramDef {
  skill: string;
  program: string;
  modality: Modality;
  hours: number;
  costUsd: number;
}

export const SKILL_TAXONOMY: SkillDef[] = [
  { name: "Retail Banking Products", aliases: ["retail banking", "personal banking", "branch banking"], category: "Banking Domain" },
  { name: "Customer Service", aliases: ["customer service", "client satisfaction", "customer inquiries"], category: "Banking Domain" },
  { name: "Corporate Banking", aliases: ["corporate banking", "sme banking", "commercial banking"], category: "Banking Domain" },
  { name: "Credit Analysis", aliases: ["credit analysis", "credit risk", "lending"], category: "Risk & Credit" },
  { name: "Credit Underwriting", aliases: ["underwriting", "loan origination"], category: "Risk & Credit" },
  { name: "Risk Management", aliases: ["risk management", "risk assessment", "operational risk"], category: "Risk & Credit" },
  { name: "Basel / Capital Adequacy", aliases: ["basel", "capital adequacy", "rwa"], category: "Risk & Credit" },
  { name: "IFRS 9 / Expected Credit Loss", aliases: ["ifrs 9", "ecl", "expected credit loss"], category: "Risk & Credit" },
  { name: "AML / KYC", aliases: ["aml", "kyc", "cdd", "anti-money laundering", "know your customer"], category: "Compliance" },
  { name: "Sanctions Screening", aliases: ["sanctions", "ofac", "watchlist"], category: "Compliance" },
  { name: "Regulatory Compliance", aliases: ["regulatory", "cbe", "compliance", "central bank"], category: "Compliance" },
  { name: "GDPR / Data Privacy", aliases: ["gdpr", "data privacy", "pii"], category: "Compliance" },
  { name: "Treasury Operations", aliases: ["treasury", "almm", "liquidity"], category: "Treasury" },
  { name: "ALM / Liquidity", aliases: ["asset liability", "liquidity risk", "alm"], category: "Treasury" },
  { name: "Trade Finance", aliases: ["trade finance", "letters of credit", "lc"], category: "Banking Domain" },
  { name: "Payments & Cards", aliases: ["payments", "cards", "ach", "swift", "rtgs"], category: "Operations" },
  { name: "Core Banking Systems", aliases: ["core banking", "t24", "finacle", "flexcube", "path solutions"], category: "Operations" },
  { name: "Operations Control", aliases: ["operations", "back office", "settlement"], category: "Operations" },
  { name: "Digital Banking", aliases: ["digital banking", "mobile banking", "omnichannel", "internet banking"], category: "Digital" },
  { name: "Product Ownership", aliases: ["product owner", "product management", "okrs"], category: "Digital" },
  { name: "Agile Delivery", aliases: ["agile", "scrum", "safe", "sprint", "kanban"], category: "Delivery" },
  { name: "Release Governance", aliases: ["release", "uat", "go-live", "quality gates"], category: "Delivery" },
  { name: "Vendor Management", aliases: ["vendor", "sla", "outsourcing", "third-party"], category: "Leadership" },
  { name: "Manual Testing", aliases: ["manual testing", "test cases", "test plan", "regression"], category: "Quality" },
  { name: "Test Automation", aliases: ["selenium", "cypress", "robot framework", "testng", "automation testing", "pom"], category: "Quality" },
  { name: "API Testing", aliases: ["postman", "rest assured", "restassured", "api testing"], category: "Quality" },
  { name: "Performance Testing", aliases: ["jmeter", "blazemeter", "performance testing", "load testing"], category: "Quality" },
  { name: "Mobile Testing", aliases: ["mobile testing", "appium", "ct-mat"], category: "Quality" },
  { name: "Security Testing", aliases: ["security testing", "owasp", "penetration"], category: "Security" },
  { name: "AI / GenAI Quality", aliases: ["genai", "llm", "prompt engineering", "ai testing", "model validation"], category: "AI" },
  { name: "ISTQB Methodologies", aliases: ["istqb", "ctfl", "quality methodologies"], category: "Quality" },
  { name: "Defect Management", aliases: ["jira", "azure devops", "tfs", "bug", "defect"], category: "Quality" },
  { name: "CMMI / ASPICE", aliases: ["cmmi", "aspice", "a-spice"], category: "Quality" },
  { name: "SQL / Databases", aliases: ["sql", "mysql", "sql server", "pl/sql", "oracle"], category: "Technology" },
  { name: "Java", aliases: ["java", "oop"], category: "Technology" },
  { name: "Python", aliases: ["python"], category: "Technology" },
  { name: "JavaScript / TypeScript", aliases: ["javascript", "typescript", "js"], category: "Technology" },
  { name: ".NET", aliases: [".net", "c#", "entity framework"], category: "Technology" },
  { name: "CI/CD & DevOps", aliases: ["ci/cd", "jenkins", "github actions", "devops", "docker"], category: "Technology" },
  { name: "Git / Version Control", aliases: ["git", "github", "svn"], category: "Technology" },
  { name: "Cybersecurity Fundamentals", aliases: ["cyber security", "cybersecurity", "infosec"], category: "Security" },
  { name: "Data Analysis", aliases: ["data analysis", "analytics", "excel", "power bi"], category: "Data" },
  { name: "Accounting / IFRS", aliases: ["accounting", "ifrs", "oracle financial", "general accountant"], category: "Finance" },
  { name: "Leadership", aliases: ["leadership", "team lead", "head of", "mentorship", "hiring"], category: "Leadership" },
  { name: "Stakeholder Management", aliases: ["stakeholder", "executive", "steering"], category: "Leadership" },
  { name: "Communication", aliases: ["communication", "presentation", "client-facing"], category: "Soft Skills" },
  { name: "Problem Solving", aliases: ["problem-solving", "analytical thinking", "critical thinking"], category: "Soft Skills" },
  { name: "People Management", aliases: ["hiring", "team building", "coaching", "org design"], category: "Leadership" },
  { name: "Strategic Planning", aliases: ["strategy", "okr", "strategic planning", "roadmap"], category: "Leadership" },
  { name: "Data Migration Testing", aliases: ["data migration", "interface testing"], category: "Quality" },
  { name: "Embedded / Specialized Testing", aliases: ["embedded", "xml", ".net applications"], category: "Quality" },
  { name: "English Proficiency", aliases: ["english"], category: "Languages" },
  { name: "Arabic Proficiency", aliases: ["arabic"], category: "Languages" },
];

export const ROLES: RoleDef[] = [
  {
    id: "qa-engineer",
    title: "Software Quality Engineer",
    department: "Quality Assurance",
    minSeniority: "Junior",
    required: [
      { skill: "Manual Testing", level: 4 },
      { skill: "Test Automation", level: 3 },
      { skill: "API Testing", level: 3 },
      { skill: "ISTQB Methodologies", level: 3 },
      { skill: "Defect Management", level: 3 },
      { skill: "SQL / Databases", level: 2 },
      { skill: "Agile Delivery", level: 3 },
    ],
  },
  {
    id: "qa-lead",
    title: "QA Team Lead / Test Lead",
    department: "Quality Assurance",
    minSeniority: "Lead",
    required: [
      { skill: "Manual Testing", level: 4 },
      { skill: "Test Automation", level: 4 },
      { skill: "Performance Testing", level: 3 },
      { skill: "Release Governance", level: 4 },
      { skill: "Leadership", level: 4 },
      { skill: "Agile Delivery", level: 4 },
      { skill: "Stakeholder Management", level: 3 },
    ],
  },
  {
    id: "head-qc",
    title: "Head of Quality & Agile Delivery",
    department: "Quality Assurance",
    minSeniority: "Head",
    required: [
      { skill: "Leadership", level: 5 },
      { skill: "Strategic Planning", level: 4 },
      { skill: "Digital Banking", level: 4 },
      { skill: "Release Governance", level: 5 },
      { skill: "Vendor Management", level: 4 },
      { skill: "People Management", level: 5 },
      { skill: "AI / GenAI Quality", level: 3 },
      { skill: "Agile Delivery", level: 5 },
    ],
  },
  {
    id: "digital-qa",
    title: "Digital Banking QA Specialist",
    department: "Digital Banking",
    minSeniority: "Mid",
    required: [
      { skill: "Digital Banking", level: 4 },
      { skill: "Mobile Testing", level: 4 },
      { skill: "Test Automation", level: 4 },
      { skill: "API Testing", level: 4 },
      { skill: "Payments & Cards", level: 3 },
      { skill: "AML / KYC", level: 2 },
    ],
  },
  {
    id: "core-banking-qa",
    title: "Core Banking QA Analyst",
    department: "Operations & Payments",
    minSeniority: "Mid",
    required: [
      { skill: "Core Banking Systems", level: 4 },
      { skill: "Manual Testing", level: 4 },
      { skill: "SQL / Databases", level: 4 },
      { skill: "Retail Banking Products", level: 3 },
      { skill: "Accounting / IFRS", level: 2 },
    ],
  },
  {
    id: "retail-officer",
    title: "Retail Banking Officer",
    department: "Retail Banking",
    minSeniority: "Junior",
    required: [
      { skill: "Retail Banking Products", level: 4 },
      { skill: "Customer Service", level: 4 },
      { skill: "AML / KYC", level: 3 },
      { skill: "Communication", level: 4 },
    ],
  },
  {
    id: "credit-analyst",
    title: "Credit Analyst",
    department: "Credit Risk",
    minSeniority: "Mid",
    required: [
      { skill: "Credit Analysis", level: 4 },
      { skill: "Credit Underwriting", level: 3 },
      { skill: "IFRS 9 / Expected Credit Loss", level: 3 },
      { skill: "Accounting / IFRS", level: 3 },
      { skill: "Risk Management", level: 3 },
    ],
  },
  {
    id: "aml-officer",
    title: "AML / KYC Officer",
    department: "Compliance & AML",
    minSeniority: "Mid",
    required: [
      { skill: "AML / KYC", level: 5 },
      { skill: "Sanctions Screening", level: 4 },
      { skill: "Regulatory Compliance", level: 4 },
      { skill: "Risk Management", level: 3 },
    ],
  },
  {
    id: "cyber-analyst",
    title: "Cybersecurity Analyst",
    department: "Cybersecurity",
    minSeniority: "Mid",
    required: [
      { skill: "Cybersecurity Fundamentals", level: 4 },
      { skill: "Security Testing", level: 4 },
      { skill: "Regulatory Compliance", level: 3 },
      { skill: "CI/CD & DevOps", level: 2 },
    ],
  },
  {
    id: "data-analyst",
    title: "Data & MI Analyst",
    department: "Data & Analytics",
    minSeniority: "Mid",
    required: [
      { skill: "Data Analysis", level: 4 },
      { skill: "SQL / Databases", level: 4 },
      { skill: "Python", level: 3 },
      { skill: "Risk Management", level: 2 },
    ],
  },
  {
    id: "sre-engineer",
    title: "Digital Platform Engineer",
    department: "Information Technology",
    minSeniority: "Mid",
    required: [
      { skill: "CI/CD & DevOps", level: 4 },
      { skill: "Java", level: 3 },
      { skill: "SQL / Databases", level: 3 },
      { skill: "Git / Version Control", level: 4 },
      { skill: "Digital Banking", level: 2 },
    ],
  },
  {
    id: "treasury-analyst",
    title: "Treasury Analyst",
    department: "Treasury & Markets",
    minSeniority: "Mid",
    required: [
      { skill: "Treasury Operations", level: 4 },
      { skill: "ALM / Liquidity", level: 4 },
      { skill: "Risk Management", level: 3 },
      { skill: "Data Analysis", level: 3 },
    ],
  },
  {
    id: "internal-auditor",
    title: "Internal Auditor",
    department: "Internal Audit",
    minSeniority: "Mid",
    required: [
      { skill: "Regulatory Compliance", level: 4 },
      { skill: "Risk Management", level: 4 },
      { skill: "Accounting / IFRS", level: 3 },
      { skill: "AML / KYC", level: 3 },
    ],
  },
];

export const PROGRAMS: ProgramDef[] = [
  { skill: "AML / KYC", program: "CBE-Aligned AML/CFT Practitioner", modality: "Classroom", hours: 24, costUsd: 850 },
  { skill: "Sanctions Screening", program: "Sanctions & Watchlist Operations", modality: "E-Learning", hours: 12, costUsd: 320 },
  { skill: "Regulatory Compliance", program: "Banking Regulatory Landscape (CBE / Basel)", modality: "Classroom", hours: 16, costUsd: 600 },
  { skill: "Credit Analysis", program: "Credit Analysis for Bankers", modality: "Classroom", hours: 32, costUsd: 1100 },
  { skill: "IFRS 9 / Expected Credit Loss", program: "IFRS 9 & ECL Modelling for Credit Teams", modality: "Certification", hours: 20, costUsd: 900 },
  { skill: "Digital Banking", program: "Digital Channels & Omnichannel Banking", modality: "Classroom", hours: 16, costUsd: 700 },
  { skill: "Test Automation", program: "Enterprise Test Automation (Selenium / Cypress)", modality: "Certification", hours: 40, costUsd: 1200 },
  { skill: "API Testing", program: "API Quality Engineering for Banking Services", modality: "E-Learning", hours: 16, costUsd: 400 },
  { skill: "Performance Testing", program: "Performance Engineering with JMeter", modality: "Classroom", hours: 20, costUsd: 750 },
  { skill: "Mobile Testing", program: "Mobile Banking Test Academy (Appium / ISTQB MAT)", modality: "Certification", hours: 24, costUsd: 800 },
  { skill: "AI / GenAI Quality", program: "AI Model Validation & GenAI Quality Assurance", modality: "Classroom", hours: 16, costUsd: 950 },
  { skill: "Leadership", program: "Banking People Leadership Programme", modality: "Mentoring", hours: 24, costUsd: 1400 },
  { skill: "Strategic Planning", program: "OKR & Strategic Execution for Bank Leaders", modality: "Classroom", hours: 12, costUsd: 650 },
  { skill: "Agile Delivery", program: "SAFe / Agile at Scale for Banking Squads", modality: "Certification", hours: 16, costUsd: 720 },
  { skill: "Core Banking Systems", program: "Core Banking Functional Academy", modality: "On-the-Job", hours: 40, costUsd: 500 },
  { skill: "Cybersecurity Fundamentals", program: "Bank Cybersecurity Essentials", modality: "E-Learning", hours: 16, costUsd: 380 },
  { skill: "Security Testing", program: "Application Security Testing for Digital Banks", modality: "Classroom", hours: 20, costUsd: 880 },
  { skill: "SQL / Databases", program: "SQL for Banking Operations & QA", modality: "E-Learning", hours: 16, costUsd: 280 },
  { skill: "Data Analysis", program: "MI & Analytics for Bankers", modality: "Classroom", hours: 20, costUsd: 620 },
  { skill: "Payments & Cards", program: "Payments, Cards & Instant Rails", modality: "Classroom", hours: 16, costUsd: 700 },
  { skill: "Treasury Operations", program: "Treasury & Markets Foundation", modality: "Classroom", hours: 24, costUsd: 980 },
  { skill: "Customer Service", program: "Affluent & Branch Service Excellence", modality: "On-the-Job", hours: 12, costUsd: 180 },
  { skill: "Retail Banking Products", program: "Retail Product Suite Certification", modality: "E-Learning", hours: 12, costUsd: 220 },
  { skill: "Release Governance", program: "Bank Release & Production Readiness", modality: "On-the-Job", hours: 12, costUsd: 300 },
  { skill: "Vendor Management", program: "Third-Party Risk & Vendor Governance", modality: "Classroom", hours: 12, costUsd: 540 },
  { skill: "People Management", program: "Hiring & Developing Banking Talent", modality: "Mentoring", hours: 16, costUsd: 800 },
  { skill: "CI/CD & DevOps", program: "DevOps for Regulated Environments", modality: "Classroom", hours: 20, costUsd: 760 },
  { skill: "Accounting / IFRS", program: "Bank Accounting & IFRS Refresh", modality: "E-Learning", hours: 16, costUsd: 350 },
];

export function programFor(skill: string): ProgramDef {
  return (
    PROGRAMS.find((p) => p.skill === skill) ?? {
      skill,
      program: `${skill} Development Pathway`,
      modality: "E-Learning",
      hours: 12,
      costUsd: 350,
    }
  );
}

export const SENIORITY_RANK: Record<Seniority, number> = {
  Junior: 1,
  Mid: 2,
  Senior: 3,
  Lead: 4,
  Head: 5,
  Executive: 6,
};
