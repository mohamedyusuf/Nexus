/**
 * Nexus CV extraction v3 — shared spec constants from:
 * - Nexus_AI_Inclusive_Master_Extraction_Prompt_v3_Dynamic_Date_All_Statuses.txt
 * - Nexus_CV_Extraction_Technical_Corrections_and_Implementation_Specification.docx
 */

/** Run date for experience calculations — determined at processing time, never hard-coded. */
export function getExtractionRunDate(): { iso: string; label: string } {
  const now = new Date();
  return {
    iso: now.toISOString().slice(0, 10),
    label: now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
  };
}

export const MISSING_FIELD = "Not Mentioned";
export const UNABLE_TO_CALCULATE_EXPERIENCE = "Unable to calculate accurately";

/** Controlled department taxonomy (v3). */
export const NEXUS_DEPARTMENTS = [
  "SMEs",
  "Branches",
  "Retail",
  "Corporate Banking",
  "Credit",
  "Risk",
  "Operations",
  "Treasury",
  "Finance",
  "HR",
  "Compliance",
  "Internal Audit",
  "IT",
  "Digital Banking",
  "Cards",
  "Customer Service",
  "Trade Finance",
  "Collections",
  "Marketing",
  "Legal",
  "Investment Banking",
  "Wealth Management",
  "Private Banking",
  "Business Development",
  "Data & Analytics",
  "Information Security",
  "Quality Assurance",
  "Research",
  "Public Affairs",
  "Other",
] as const;

export type NexusDepartment = (typeof NEXUS_DEPARTMENTS)[number];

/** Map legacy / alias department labels to approved taxonomy. */
export const DEPARTMENT_ALIASES: Record<string, NexusDepartment | "Other"> = {
  "Information Technology": "IT",
  Cybersecurity: "Information Security",
  Accounting: "Finance",
  "Internal audit": "Internal Audit",
  "Digital banking": "Digital Banking",
  "Corporate banking": "Corporate Banking",
  "Trade finance": "Trade Finance",
  "Customer service": "Customer Service",
  "Private banking": "Private Banking",
  "Wealth management": "Wealth Management",
  "Investment banking": "Investment Banking",
  "Business development": "Business Development",
  "Data & Analytics": "Data & Analytics",
  "Data and Analytics": "Data & Analytics",
  "N/A": "Other",
};

export function normalizeDepartment(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || /^n\/a$/i.test(trimmed)) return null;
  if ((NEXUS_DEPARTMENTS as readonly string[]).includes(trimmed)) return trimmed;
  const alias = DEPARTMENT_ALIASES[trimmed];
  if (alias) return alias;
  const ci = NEXUS_DEPARTMENTS.find((d) => d.toLowerCase() === trimmed.toLowerCase());
  return ci ?? null;
}

export type NexusValidationCode =
  | "E001_INVALID_NAME"
  | "E002_NAME_LABEL_CONTAMINATION"
  | "E003_MISSING_EMPLOYER"
  | "E004_EMPLOYER_CONTAINS_POSITION"
  | "E005_EMPLOYER_CONTAINS_DATE"
  | "E006_POSITION_IS_RESPONSIBILITY"
  | "E007_POSITION_CONTAINS_DATE"
  | "E008_INVALID_DEPARTMENT"
  | "E009_LOW_DEPARTMENT_CONFIDENCE"
  | "E010_EXPERIENCE_DATE_CONFLICT"
  | "E011_OVERLAPPING_EXPERIENCE"
  | "E012_TRAINING_CONTAMINATION"
  | "E013_DUPLICATE_CANDIDATE"
  | "E014_MULTIPLE_CANDIDATES_IN_FILE"
  | "E015_ZERO_CANDIDATES_IN_FILE";

export type NexusValidationStatus = "PASS" | "REVIEW" | "FAIL";

export const ENGLISH_TRAINING_PATTERN =
  /\b(english course|english conversation|business english|workplace english|career english|speaking course|grammar course|reading course|cefr|ielts|toefl|berlitz|british council|english b[12]|english a[12]|english c[12]|english training|learn english|english program|english programme|english certificate)\b/i;

export const ACADEMIC_DEGREE_PATTERN =
  /\b(bachelor|b\.?sc|b\.?a\b|master|m\.?sc|m\.?ba|ph\.?d|doctorate|faculty of|university course|graduated|degree in|diploma in engineering)\b/i;

export const INTERNSHIP_TRAINING_PATTERN =
  /\b(internship training|summer internship|trainee program|student internship|internship placement)\b/i;

export const EMPLOYER_DATE_PATTERN = /\(\s*\d{4}\s*[-–—]\s*(?:present|current|\d{4})/i;

export const POSITION_ACTION_VERB =
  /^(coach|manage|lead|develop|implement|support|assist|coordinate|drive|ensure|prepare|conduct|monitor|analyze|analyse|oversee|maintain|build|create|design|deliver|provide|perform|work with|responsible for)\b/i;
