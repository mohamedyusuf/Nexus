import type { ExtractionRow } from "./extraction-shared";
import type { ExtractionMetadata } from "./nexus-extraction-meta";
import {
  ACADEMIC_DEGREE_PATTERN,
  EMPLOYER_DATE_PATTERN,
  ENGLISH_TRAINING_PATTERN,
  INTERNSHIP_TRAINING_PATTERN,
  normalizeDepartment,
  POSITION_ACTION_VERB,
  type NexusValidationCode,
} from "./nexus-extraction-spec";
import { isMissingField } from "./nexus-field-values";
import { isLikelyPersonName } from "./person-name";

export type NexusReviewIssue = {
  field: keyof ExtractionRow | "general";
  severity: "high" | "medium" | "low";
  code?: NexusValidationCode;
  extracted: string;
  suggested: string;
  reason: string;
};

function issue(
  field: NexusReviewIssue["field"],
  severity: NexusReviewIssue["severity"],
  code: NexusValidationCode,
  extracted: string,
  suggested: string,
  reason: string,
): NexusReviewIssue {
  return { field, severity, code, extracted, suggested, reason };
}

export function nexusHeuristicIssues(
  fileName: string,
  row: ExtractionRow,
  cvText?: string,
  options?: { duplicateCandidate?: boolean; fileHashDuplicate?: boolean; metadata?: ExtractionMetadata },
): NexusReviewIssue[] {
  const issues: NexusReviewIssue[] = [];

  const name = row.name.trim();
  if (/^(name|full name|candidate name|resume|curriculum vitae|cv)\b/i.test(name)) {
    issues.push(
      issue("name", "high", "E002_NAME_LABEL_CONTAMINATION", row.name, "", "Name field contains a label, not a person name."),
    );
  } else if (!isLikelyPersonName(name)) {
    issues.push(
      issue(
        "name",
        "high",
        "E001_INVALID_NAME",
        row.name,
        "",
        "Extracted name looks like a section heading, business phrase, or skill — not a person name.",
      ),
    );
  }
  if (/^(unknown candidate|n\/a|not mentioned)$/i.test(name)) {
    issues.push(
      issue("name", "high", "E001_INVALID_NAME", row.name, "", "No reliable person name from CV header or email."),
    );
  }
  if (/^(mr|mrs|ms|dr)\.?\s+\S+$/i.test(name) && name.split(/\s+/).length <= 2) {
    issues.push(
      issue("name", "high", "E001_INVALID_NAME", row.name, "", "Name incomplete (title + first name only)."),
    );
  }

  const employer = row.employer.trim();
  if (!employer || /^n\/a$/i.test(employer)) {
    issues.push(issue("employer", "medium", "E003_MISSING_EMPLOYER", row.employer, "", "No current/most recent employer extracted."));
  } else if (EMPLOYER_DATE_PATTERN.test(employer) || /\b(present|current|\d{4}\s*[-–—])\b/i.test(employer)) {
    issues.push(
      issue(
        "employer",
        "high",
        "E005_EMPLOYER_CONTAINS_DATE",
        row.employer,
        "",
        "Employer field must contain organization name only — no employment dates.",
      ),
    );
  } else if (/\s[-–—]\s/.test(employer) && employer.length > 40) {
    issues.push(
      issue(
        "employer",
        "high",
        "E004_EMPLOYER_CONTAINS_POSITION",
        row.employer,
        "",
        "Employer field appears to combine organization with job title — split and keep org only.",
      ),
    );
  }

  const position = row.position.trim();
  if (position.length > 120 || POSITION_ACTION_VERB.test(position)) {
    issues.push(
      issue(
        "position",
        "high",
        "E006_POSITION_IS_RESPONSIBILITY",
        row.position,
        "",
        "Position looks like a responsibility bullet or sentence, not a job title.",
      ),
    );
  }
  if (EMPLOYER_DATE_PATTERN.test(position) || /\b\d{4}\b/.test(position) && position.length > 30) {
    issues.push(
      issue(
        "position",
        "high",
        "E007_POSITION_CONTAINS_DATE",
        row.position,
        "",
        "Position must not contain employer name or employment dates.",
      ),
    );
  }

  const dept = row.department.trim();
  if (dept && !/^n\/a$/i.test(dept) && dept === "Other") {
    issues.push(
      issue(
        "department",
        "medium",
        "E009_LOW_DEPARTMENT_CONFIDENCE",
        row.department,
        "",
        "Department classified as Other — low confidence; review recommended.",
      ),
    );
  } else if (dept && !/^n\/a$/i.test(dept) && !normalizeDepartment(dept)) {
    issues.push(
      issue(
        "department",
        "medium",
        "E008_INVALID_DEPARTMENT",
        row.department,
        "",
        "Department is outside the approved v3 taxonomy.",
      ),
    );
  }

  if (/unable to calculate/i.test(row.years.trim())) {
    issues.push(
      issue(
        "years",
        "medium",
        "E010_EXPERIENCE_DATE_CONFLICT",
        row.years,
        "",
        "Experience could not be calculated accurately from employment dates.",
      ),
    );
  } else if (/^0(\.0)?\s*years$/i.test(row.years.trim()) || row.years === "0.0 Years") {
    issues.push(
      issue(
        "years",
        "medium",
        "E010_EXPERIENCE_DATE_CONFLICT",
        row.years,
        "",
        "Zero years may indicate missing or excluded employment intervals.",
      ),
    );
  }

  if (options?.metadata?.overlappingEmploymentDetected) {
    issues.push(
      issue(
        "years",
        "medium",
        "E011_OVERLAPPING_EXPERIENCE",
        row.years,
        row.years,
        `Overlapping employment intervals detected — ${options.metadata.overlapMonthsRemoved ?? 0} month(s) removed before merge.`,
      ),
    );
  }

  const training = row.training.trim();
  if (training && !/^n\/a$/i.test(training)) {
    if (ACADEMIC_DEGREE_PATTERN.test(training)) {
      issues.push(
        issue(
          "training",
          "high",
          "E012_TRAINING_CONTAMINATION",
          row.training,
          "",
          "Academic degrees/university courses belong in Education, not Training Programs.",
        ),
      );
    }
    if (INTERNSHIP_TRAINING_PATTERN.test(training)) {
      issues.push(
        issue(
          "training",
          "high",
          "E012_TRAINING_CONTAMINATION",
          row.training,
          "",
          "Internship/student training must be excluded from Training Programs.",
        ),
      );
    }
    if (ENGLISH_TRAINING_PATTERN.test(training)) {
      issues.push(
        issue(
          "training",
          "medium",
          "E012_TRAINING_CONTAMINATION",
          row.training,
          "",
          "English-language learning courses must be excluded from final Training Programs.",
        ),
      );
    }
    if (/\bmicrosoft office\b/i.test(training) && !/\b(certified|certification|icdl)\b/i.test(training)) {
      issues.push(
        issue(
          "training",
          "medium",
          "E012_TRAINING_CONTAMINATION",
          row.training,
          "",
          "Generic software skills are not certifications unless explicitly certified.",
        ),
      );
    }
  }

  if (cvText) {
    const nameHits = [...cvText.matchAll(/\b(curriculum vitae|resume)\b/gi)].length;
    const emailHits = (cvText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []).length;
    if (emailHits >= 3 || nameHits >= 2) {
      issues.push(
        issue(
          "general",
          "high",
          "E014_MULTIPLE_CANDIDATES_IN_FILE",
          fileName,
          "",
          "CV may contain multiple candidates — manual review required.",
        ),
      );
    }
    if (isMissingField(row.name) && cvText.trim().length > 200) {
      issues.push(
        issue(
          "general",
          "high",
          "E015_ZERO_CANDIDATES_IN_FILE",
          row.name,
          "",
          "No reliable candidate identity extracted despite readable CV content.",
        ),
      );
    }
  }

  if (options?.duplicateCandidate || options?.fileHashDuplicate) {
    issues.push(
      issue(
        "general",
        "medium",
        "E013_DUPLICATE_CANDIDATE",
        fileName,
        "",
        options.fileHashDuplicate ? "Exact duplicate file (SHA-256 hash match)." : "Duplicate candidate detected.",
      ),
    );
  }

  void fileName;
  return issues;
}

export function deriveValidationStatus(issues: NexusReviewIssue[]): "PASS" | "REVIEW" | "FAIL" {
  if (issues.some((i) => i.severity === "high")) return "FAIL";
  if (issues.some((i) => i.severity === "medium")) return "REVIEW";
  return "PASS";
}
