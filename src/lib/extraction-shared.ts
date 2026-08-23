/** Client-safe extraction types and constants (no server/Node dependencies). */

/** Reference date for years-of-experience calculations (9 July 2026). */
export const EXTRACTION_REFERENCE_DATE = "2026-07-09";
export const EXTRACTION_REFERENCE_LABEL = "July 9, 2026";

/** Allowed department values for the extraction sheet. */
export const EXTRACTION_DEPARTMENTS = [
  "Retail",
  "Branches",
  "SMEs",
  "Finance",
  "HR",
  "Risk",
  "Compliance",
  "Marketing",
  "Information Technology",
  "Quality Assurance",
  "Treasury",
  "Research",
  "Public Affairs",
  "Credit",
  "N/A",
] as const;

export type ExtractionDepartment = (typeof EXTRACTION_DEPARTMENTS)[number];

export interface ExtractionRow {
  name: string;
  employer: string;
  department: string;
  position: string;
  years: string;
  training: string;
}

export type ExtractionAiFix = {
  field: keyof ExtractionRow;
  from: string;
  to: string;
  severity: "high" | "medium" | "low";
  reason: string;
};

export type ExtractionAiReview = {
  llmReviewed: boolean;
  fixesApplied: number;
  reviewPasses?: number;
  fixes: ExtractionAiFix[];
  issues?: Array<{
    field: string;
    severity: string;
    extracted: string;
    suggested: string;
    reason: string;
  }>;
  notes?: string;
  modelUsed?: string;
};

/** User-facing label when AI review did not complete. */
export function aiReviewStatusLabel(review?: ExtractionAiReview | null): string {
  if (!review) return "Not reviewed";
  if (review.llmReviewed) {
    if (!review.fixesApplied) return "OK — no corrections needed";
    return `${review.fixesApplied} correction(s)`;
  }
  const reason = review.issues?.find((i) => i.field === "general")?.reason ?? review.notes ?? "";
  if (/no usage left|usage limit|quota|billing|credits? exhausted/i.test(reason)) {
    return "AI provider quota exhausted — check OpenRouter credits";
  }
  if (/invalid.*key|unauthorized|authentication|missing openrouter|401/i.test(reason)) {
    return /vercel/i.test(reason)
      ? "OpenRouter API key missing on Vercel — add OPENROUTER_API_KEY in project Environment Variables"
      : "OpenRouter API key invalid — set OPENROUTER_API_KEY in .env.local";
  }
  if (/failed after retries|temporarily unavailable|rate[- ]?limit|timeout/i.test(reason)) {
    return "AI review temporarily unavailable — retry upload";
  }
  if (reason) return reason.length > 90 ? `${reason.slice(0, 87)}…` : reason;
  return "Review unavailable";
}

/** Extraction row plus optional AI QA metadata (upload / extraction APIs). */
export type ExtractionRowWithReview = ExtractionRow & {
  fileName?: string;
  employeeId?: string;
  aiReview?: ExtractionAiReview;
  /** @deprecated use aiReview.llmReviewed */
  aiReviewed?: boolean;
  /** @deprecated use aiReview.fixesApplied */
  fixesApplied?: number;
};

export const EXTRACTION_BATCH_SIZE = 15;

export const EXTRACTION_HEADERS = [
  "Name",
  "Current/Most Recent Bank or Employer",
  "Department",
  "Position",
  "Total Years of Professional Experience",
  "Training Programs & Certifications",
] as const;

export const EXTRACTION_DISPLAY_HEADERS: { label: string; full: string; key: keyof ExtractionRow }[] = [
  { label: "Name", full: EXTRACTION_HEADERS[0], key: "name" },
  { label: "Employer", full: EXTRACTION_HEADERS[1], key: "employer" },
  { label: "Department", full: EXTRACTION_HEADERS[2], key: "department" },
  { label: "Position", full: EXTRACTION_HEADERS[3], key: "position" },
  { label: "Experience", full: EXTRACTION_HEADERS[4], key: "years" },
  { label: "Training & certifications", full: EXTRACTION_HEADERS[5], key: "training" },
];

export function splitTrainingItems(training: string): string[] {
  if (!training || /^n\/a$/i.test(training.trim())) return [];
  return training
    .replace(/\.$/, "")
    .split(/\s*;\s*|\n|•|/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length > 2 && !/^n\/a$/i.test(s));
}
