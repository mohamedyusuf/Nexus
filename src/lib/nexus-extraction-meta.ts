import type { ExtractionRow } from "./extraction-shared";
import type { CvSection } from "./nexus-section-parser";

export const PARSER_VERSION = "nexus-v3.1.0";
export const CLASSIFICATION_RULE_VERSION = "dept-v3-2026";

export type TrainingItemCategory =
  | "Professional Certification"
  | "Professional Training"
  | "Technical Certification"
  | "Banking Training"
  | "Compliance / Risk Training"
  | "Professional Diploma"
  | "Language Course"
  | "Soft Skills"
  | "Workshop"
  | "Online Course"
  | "Academic Degree"
  | "Internship / Training Placement"
  | "Student Activity"
  | "Other Professional Development"
  | "Excluded";

export type ClassifiedTrainingItem = {
  name: string;
  category: TrainingItemCategory;
  provider?: string;
  year?: string;
  status?: "Completed" | "In Progress" | "Candidate" | "Studying" | "Expired" | "Unknown";
  includedInFinal: boolean;
  excludeReason?: string;
};

export type EmploymentInterval = {
  startIso: string;
  endIso: string;
  qualifying: boolean;
  sourceSnippet?: string;
};

export type FieldProvenance = {
  sourceSection: CvSection | "inferred";
  sourceSnippet?: string;
  rawValue: string;
  normalizedValue: string;
  confidence: number;
  validationFlags?: string[];
};

export type ExtractionMetadata = {
  parserVersion: string;
  classificationRuleVersion: string;
  runDate: string;
  sectionsDetected: string[];
  fields: Partial<Record<keyof ExtractionRow, FieldProvenance>>;
  trainingRawAll: string[];
  trainingClassified: ClassifiedTrainingItem[];
  trainingFinal: string;
  employmentIntervals: EmploymentInterval[];
  overlappingEmploymentDetected: boolean;
  overlapMonthsRemoved?: number;
  experienceCalculable: boolean;
  explicitDepartment?: string;
  departmentClassificationBasis?: "explicit_unit" | "title_keyword" | "responsibility" | "employer_context" | "inferred";
  departmentConfidence?: number;
  validationCodes: string[];
  validationStatus: "PASS" | "REVIEW" | "FAIL";
};

export function emptyExtractionMetadata(runDate: string): ExtractionMetadata {
  return {
    parserVersion: PARSER_VERSION,
    classificationRuleVersion: CLASSIFICATION_RULE_VERSION,
    runDate,
    sectionsDetected: [],
    fields: {},
    trainingRawAll: [],
    trainingClassified: [],
    trainingFinal: "",
    employmentIntervals: [],
    overlappingEmploymentDetected: false,
    experienceCalculable: false,
    validationCodes: [],
    validationStatus: "PASS",
  };
}

export function deriveMetadataValidationStatus(codes: string[]): "PASS" | "REVIEW" | "FAIL" {
  const failCodes = new Set(["E001", "E002", "E004", "E005", "E006", "E007", "E012", "E014", "E015"]);
  const reviewCodes = new Set(["E003", "E008", "E009", "E010", "E011", "E013"]);
  const prefixes = codes.map((c) => c.split("_")[0] ?? c);
  if (prefixes.some((p) => failCodes.has(p))) return "FAIL";
  if (prefixes.some((p) => reviewCodes.has(p))) return "REVIEW";
  return "PASS";
}

/** Classify training item per v3 spec (extract first, classify second, filter last). */
export function classifyTrainingItem(name: string): ClassifiedTrainingItem {
  const cleaned = name.replace(/\s+/g, " ").trim();
  let status: ClassifiedTrainingItem["status"] = "Unknown";
  if (/\b(in progress|studying|candidate|part\s*i+|part\s*ii)\b/i.test(cleaned)) status = "In Progress";
  else if (/\b(completed|certified|awarded)\b/i.test(cleaned)) status = "Completed";
  else if (/\bexpired\b/i.test(cleaned)) status = "Expired";

  const year = cleaned.match(/\b(19|20)\d{2}\b/)?.[0];

  let category: TrainingItemCategory = "Other Professional Development";
  let includedInFinal = true;
  let excludeReason: string | undefined;

  if (/\b(bachelor|master|mba|ph\.?d|b\.?sc|m\.?sc|faculty|university course|graduation project|degree in)\b/i.test(cleaned)) {
    category = "Academic Degree";
    includedInFinal = false;
    excludeReason = "Academic degree — belongs in Education";
  } else if (/\b(internship|summer internship|student internship|trainee program)\b/i.test(cleaned)) {
    category = "Internship / Training Placement";
    includedInFinal = false;
    excludeReason = "Internship/student activity";
  } else if (/\b(english course|ielts|toefl|cefr|berlitz|british council|english conversation|business english|workplace english)\b/i.test(cleaned)) {
    category = "Language Course";
    includedInFinal = false;
    excludeReason = "English-language learning excluded from final Training Programs";
  } else if (/\b(aml|kyc|compliance|risk)\b/i.test(cleaned) && /\b(training|course|cert)/i.test(cleaned)) {
    category = "Compliance / Risk Training";
  } else if (/\b(cma|cfa|frm|pmp|acca|cpa|cia|icdl|certified|certification)\b/i.test(cleaned)) {
    category = "Professional Certification";
  } else if (/\b(workshop|seminar)\b/i.test(cleaned)) {
    category = "Workshop";
  } else if (/\b(coursera|udacity|udemy|online course)\b/i.test(cleaned)) {
    category = "Online Course";
  } else if (/\b(ebi|auc|banking institute|bank training)\b/i.test(cleaned)) {
    category = "Banking Training";
  } else if (/\b(excel|power bi|python|technical|it)\b/i.test(cleaned) && /\b(course|training|cert)/i.test(cleaned)) {
    category = "Technical Certification";
  } else if (/\b(communication|leadership|soft skills|presentation)\b/i.test(cleaned)) {
    category = "Soft Skills";
  } else if (/\b(diploma)\b/i.test(cleaned)) {
    category = "Professional Diploma";
  }

  const provider =
    cleaned.match(/\b(?:EBI|AUC|Berlitz|British Council|Google|IBM|Microsoft|CFI|Coursera)\b/i)?.[0] ??
    cleaned.match(/[-–—]\s*([A-Z][A-Za-z0-9& ]{2,40})$/)?.[1]?.trim();

  return { name: cleaned, category, provider, year, status, includedInFinal, excludeReason };
}

export function fieldProvenance(
  section: CvSection | "inferred",
  raw: string,
  normalized: string,
  confidence: number,
  snippet?: string,
  flags?: string[],
): FieldProvenance {
  return {
    sourceSection: section,
    sourceSnippet: snippet?.slice(0, 200),
    rawValue: raw,
    normalizedValue: normalized,
    confidence,
    validationFlags: flags,
  };
}
