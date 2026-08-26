import type { ExtractionAiReview, ExtractionRow } from "./extraction-shared";
import type { ExtractionMetadata } from "./nexus-extraction-meta";

export const DEPARTMENTS = [
  "Retail Banking",
  "Corporate & SME Banking",
  "Credit Risk",
  "Compliance & AML",
  "Treasury & Markets",
  "Operations & Payments",
  "Digital Banking",
  "Information Technology",
  "Quality Assurance",
  "Cybersecurity",
  "Data & Analytics",
  "Human Resources",
  "Finance & Accounting",
  "Internal Audit",
  "Legal",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const SENIORITIES = [
  "Junior",
  "Mid",
  "Senior",
  "Lead",
  "Head",
  "Executive",
] as const;

export type Seniority = (typeof SENIORITIES)[number];

export const PRIORITIES = ["Critical", "High", "Medium", "Low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const MODALITIES = [
  "Classroom",
  "E-Learning",
  "On-the-Job",
  "Certification",
  "Mentoring",
] as const;
export type Modality = (typeof MODALITIES)[number];

export type EmployeeSource = "upload" | "known-cv" | "demo";

export interface SkillScore {
  name: string;
  category: string;
  level: number;
  evidence: string;
  source: "extracted" | "inferred";
}

export interface RoleFit {
  roleId: string;
  role: string;
  department: Department;
  score: number;
  gaps: string[];
  strengths: string[];
}

export interface TrainingNeed {
  id: string;
  skill: string;
  category: string;
  currentLevel: number;
  targetLevel: number;
  priority: Priority;
  program: string;
  modality: Modality;
  hours: number;
  estimatedCostUsd: number;
  rationale: string;
}

export interface Milestone {
  title: string;
  outcome: string;
  skills: string[];
}

export interface CareerPlan {
  nextRole: string;
  stretchRole: string;
  horizon12: Milestone[];
  horizon24: Milestone[];
  horizon36: Milestone[];
}

export interface AnalysisResult {
  summary: string;
  strengths: string[];
  developmentAreas: string[];
  roleFit: RoleFit[];
  recommendedTargetRole: string;
  tna: TrainingNeed[];
  careerPlan: CareerPlan;
  riskFlags: string[];
  readinessScore: number;
  mobilityScore: number;
  flightRisk: "Low" | "Moderate" | "High";
}

export interface Employee {
  id: string;
  source: EmployeeSource;
  name: string;
  email?: string;
  phone?: string;
  location?: string;
  currentTitle: string;
  currentEmployer?: string;
  department: Department;
  seniority: Seniority;
  yearsExperience: number;
  education: string[];
  certifications: string[];
  languages: string[];
  rawText: string;
  fileName?: string;
  skills: SkillScore[];
  analysis: AnalysisResult;
  extraction: ExtractionRow;
  extractionReview?: ExtractionAiReview;
  /** v3 parser metadata: provenance, training pipeline, employment timeline, validation codes */
  extractionMetadata?: ExtractionMetadata;
  createdAt: string;
  updatedAt: string;
}

export interface UploadJob {
  id: string;
  fileName: string;
  status: "queued" | "parsing" | "analyzing" | "reviewing" | "done" | "error" | "skipped";
  employeeId?: string;
  candidateName?: string;
  error?: string;
  duplicateOf?: string;
  aiReviewed?: boolean;
  fixesApplied?: number;
  startedAt: string;
  finishedAt?: string;
}

export interface BankStrategy {
  generatedAt: string;
  workforceSize: number;
  avgReadiness: number;
  criticalGapCount: number;
  estimatedAnnualTrainingBudgetUsd: number;
  projectedRoiMultiple: number;
  executiveSummary: string;
  strategicPriorities: {
    title: string;
    rationale: string;
    impact: string;
    horizon: string;
  }[];
  academyPrograms: {
    name: string;
    audience: string;
    seats: number;
    hours: number;
    costUsd: number;
    skills: string[];
  }[];
  quarterlyRoadmap: {
    quarter: string;
    focus: string;
    programs: string[];
    kpi: string;
  }[];
  departmentReadiness: {
    department: Department;
    headcount: number;
    avgReadiness: number;
    topGap: string;
    criticalRoles: number;
  }[];
  skillHeatmap: {
    skill: string;
    category: string;
    demand: number;
    supply: number;
    gap: number;
  }[];
}

export interface SourceAuditEntry {
  fileName: string;
  status: "unique" | "duplicate" | "skipped";
  candidateName?: string;
  duplicateOf?: string;
  reason?: string;
  processingBatch?: number;
  notes?: string;
  fileHash?: string;
}

export interface StoreShape {
  employees: Employee[];
  jobs: UploadJob[];
  strategy: BankStrategy | null;
  seeded: boolean;
  audit: SourceAuditEntry[];
  processingBatchCounter?: number;
  fileHashes?: Record<string, string>;
}
