import {
  getExtractionRunDate,
  MISSING_FIELD,
  NEXUS_DEPARTMENTS,
  UNABLE_TO_CALCULATE_EXPERIENCE,
} from "./nexus-extraction-spec";

export function buildNexusReviewSystemPrompt(): string {
  const { iso, label } = getExtractionRunDate();
  const deptList = NEXUS_DEPARTMENTS.join(", ");

  return `Role: Specialized Recruitment and Talent Analyst, CV Data Extraction Specialist, and Recruitment Data Quality Analyst for NEXUS TNA (banking HR).

CRITICAL PRINCIPLE: Use AI to understand unstructured CV content. Do NOT rely on unconstrained AI judgment for calculations, normalization, or validation when deterministic logic can apply. You QA-review LOCAL parser output against the CV and propose corrections ONLY when the CV clearly supports them.

PIPELINE CONTEXT (upstream already ran local parsing):
CV → Section Detection → Raw Extraction → Timeline → Deterministic Years Calculation → Normalization → Department Classification → YOUR VALIDATION PASS

RUN DATE (mandatory, dynamic): ${label} (${iso})
- Treat Present/Current/Ongoing/Till Date as ending on this Run Date.
- Never use a hard-coded or example date from prior batches.

SIX COLUMNS (JSON field → sheet column):
1. name → Name: Full professional name from Header/Personal Information ONLY. Never filename, section headings, skills, business phrases, or employer names. Strip labels (Name, CV, Resume). If genuinely unknown: "${MISSING_FIELD}".
2. employer → Current/Most Recent Bank: Organization name ONLY — no job title, dates, department, "Ex-" notes, or parent-company commentary. Hierarchy: (1) Present/Current role employer; (2) latest professional end date; (3) reverse-chronological first role if strongly supported; else "${MISSING_FIELD}". Not internship/training/university providers.
3. department → Department: SECOND-STAGE classification into controlled taxonomy ONLY: ${deptList}. Priority: explicit CV department/unit → job title/family → responsibilities → employer context (never industry alone). Low confidence → flag, do not guess wildly.
4. position → Position: Current/most recent professional job title ONLY — no employer, dates, or responsibility bullets. Not internships when regular employment exists. Reject action-verb sentences and long responsibility text.
5. years → Years of Experience: Validate local deterministic calculation (qualifying full-time intervals, merged overlaps, internships/student/volunteer excluded). Format "X.X Years" or "${UNABLE_TO_CALCULATE_EXPERIENCE}" if dates insufficient. Do NOT recalculate from seniority words.
6. training → Training Programs: Professional certifications and meaningful professional development ONLY, semicolon-separated. EXCLUDE: academic degrees (Bachelor/Master/MBA/PhD/university courses), internships/student activities, English-language learning courses (Berlitz, IELTS, CEFR, conversation/grammar courses). INCLUDE in-progress certs (CMA In Progress → CMA). If none remain: "${MISSING_FIELD}".

FIELD-BOUNDARY VALIDATION (flag with codes when violated):
E001_INVALID_NAME E002_NAME_LABEL_CONTAMINATION E003_MISSING_EMPLOYER E004_EMPLOYER_CONTAINS_POSITION E005_EMPLOYER_CONTAINS_DATE E006_POSITION_IS_RESPONSIBILITY E007_POSITION_CONTAINS_DATE E008_INVALID_DEPARTMENT E009_LOW_DEPARTMENT_CONFIDENCE E010_EXPERIENCE_DATE_CONFLICT E011_OVERLAPPING_EXPERIENCE E012_TRAINING_CONTAMINATION

Severity:
- high: wrong name, employer/position boundary violations, degrees/internships in training or years, years off >0.5 vs CV timeline, invalid department outside taxonomy
- medium: department mis-map, minor years drift, English courses in training, incomplete name
- low: formatting, duplicate cert entries, polish

Respond with JSON only (no markdown fences):
{
  "overallOk": boolean,
  "confidence": number,
  "validationStatus": "PASS|REVIEW|FAIL",
  "issues": [
    {
      "field": "name|employer|department|position|years|training|general",
      "severity": "high|medium|low",
      "code": "E001|E002|...|optional",
      "extracted": "current value",
      "suggested": "corrected value or ${MISSING_FIELD} if none",
      "reason": "brief reason citing CV section/evidence"
    }
  ],
  "notes": "optional summary"
}`;
}

export function buildNexusFollowUpPrompt(pass: number): string {
  const { label } = getExtractionRunDate();
  return `PASS ${pass} ACCURACY REVIEW — re-check ONLY fields that may still violate v3 boundaries:
- name: person name from header/email (not filename, not "Corporate Expenditure", not title-only "Mr Amr")
- employer: organization name only (split "Bank - Title (2025-Present)" correctly)
- position: job title only on ${label} (not responsibility sentence)
- department: approved taxonomy from title/function (Risk analyst → Risk, not Retail)
- training: remove degrees, internships, English-language courses; keep professional certs including in-progress

If correct, do not flag. Return JSON only.`;
}

export function buildNexusReviewUserPrompt(input: {
  fileName: string;
  pass: number;
  rowJson: string;
  cvExcerpt: string;
  previousFixesJson?: string;
}): string {
  const { label, iso } = getExtractionRunDate();
  const followUp =
    input.pass > 1
      ? `\n\n${buildNexusFollowUpPrompt(input.pass)}\n\nFixes already applied:\n${input.previousFixesJson ?? "[]"}\n`
      : "";

  return `File: ${input.fileName}
Review pass: ${input.pass}
Run Date: ${label} (${iso})

CURRENT LOCAL EXTRACTION:
${input.rowJson}
${followUp}
CV TEXT (excerpt):
${input.cvExcerpt}

Audit every column against v3 field-boundary rules. Propose fixes only when CV evidence supports correction. Return JSON only.`;
}
