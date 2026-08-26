import { analyzeParsedCv, prepareAnalysisProfile } from "./analyzer";
import { isMissingField } from "./nexus-field-values";
import { buildExtraction, type ExtractionRow } from "./extraction";
import type { ExtractionMetadata } from "./nexus-extraction-meta";
import { inferPersonName, parseCvText, type ParsedCv } from "./parser";
import { cleanPersonName, isLikelyPersonName, nameFromEmailLocal, nameFromFileName, pickBestPersonName } from "./person-name";
import type { AnalysisResult, Employee } from "./types";

export type CvAnalysisResult = {
  parsed: ParsedCv;
  extraction: ExtractionRow;
  analysis: AnalysisResult;
  extractionMetadata?: ExtractionMetadata;
};

export function preferValidSheetName(
  extraction: ExtractionRow,
  parsed: ParsedCv,
  rawText: string,
  fileName?: string,
): string {
  const fromSheet = cleanPersonName(extraction.name);
  if (isLikelyPersonName(fromSheet) && !isMissingField(fromSheet)) {
    return fromSheet;
  }
  return canonicalCandidateName(extraction, parsed, rawText, fileName);
}

/** Prefer AI-corrected / sheet name when local header parsing yields Unknown Candidate. */
export function canonicalCandidateName(
  extraction: ExtractionRow,
  parsed: ParsedCv,
  rawText: string,
  fileName?: string,
): string {
  const resolved = resolveCandidateName(extraction, parsed, rawText, fileName);
  const fromSheet = cleanPersonName(extraction.name);
  if (
    isLikelyPersonName(fromSheet) &&
    !isMissingField(fromSheet) &&
    (isMissingField(resolved) || !isLikelyPersonName(resolved))
  ) {
    return fromSheet;
  }
  return resolved;
}

/** Apply persisted AI review fixes onto an extraction row (for display/export). */
export function extractionWithReviewFixes(
  row: ExtractionRow,
  review?: import("./extraction-shared").ExtractionAiReview,
): ExtractionRow {
  if (!review?.fixes?.length) return row;
  const next = { ...row };
  for (const fix of review.fixes) {
    if (fix.field in next && fix.to?.trim()) {
      next[fix.field as keyof ExtractionRow] = fix.to;
    }
  }
  return next;
}

/** Canonical person name from CV content for storage and deduplication. */
export function resolveCandidateName(
  extraction: ExtractionRow,
  parsed: ParsedCv,
  rawText: string,
  fileName?: string,
): string {
  const fromText = rawText.trim() ? inferPersonName(rawText) : "";
  const fromEmail = nameFromEmailLocal(parsed.email);
  const fromFile = nameFromFileName(fileName);
  return pickBestPersonName(
    [fromText, fromEmail, fromFile, parsed.name, extraction.name],
    ["header", "email", "filename", "header", "stored"],
  );
}

/** Single pipeline: raw CV text → profile, extraction sheet row, and workforce analysis. */
export function analyzeCvFromText(text: string): CvAnalysisResult {
  const parsed = parseCvText(text);
  const extraction =
    parsed.extraction ??
    buildExtraction({
      name: parsed.name,
      currentTitle: parsed.currentTitle,
      currentEmployer: parsed.currentEmployer,
      department: parsed.department,
      yearsExperience: parsed.yearsExperience,
      certifications: parsed.certifications,
      rawText: text,
    });

  const candidateName = resolveCandidateName(extraction, parsed, text);
  const synced: ParsedCv = {
    ...parsed,
    name: candidateName,
    extraction: { ...extraction, name: candidateName },
    currentEmployer: isMissingField(extraction.employer) ? parsed.currentEmployer : extraction.employer,
    currentTitle: isMissingField(extraction.position) ? parsed.currentTitle : extraction.position,
    yearsExperience: Number(extraction.years.replace(/[^\d.]/g, "")) || parsed.yearsExperience,
  };

  return {
    parsed: synced,
    extraction: synced.extraction!,
    analysis: analyzeParsedCv(synced),
    extractionMetadata: parsed.extractionMetadata,
  };
}

/** Re-sync parsed profile and workforce analysis after AI-corrected extraction fields. */
export function analysisWithExtraction(
  result: CvAnalysisResult,
  extraction: ExtractionRow,
  text: string,
  fileName?: string,
): CvAnalysisResult {
  const candidateName = preferValidSheetName(extraction, result.parsed, text, fileName);
  const syncedExtraction: ExtractionRow = { ...extraction, name: candidateName };
  const synced: ParsedCv = {
    ...result.parsed,
    name: candidateName,
    extraction: syncedExtraction,
    currentEmployer: isMissingField(syncedExtraction.employer) ? result.parsed.currentEmployer : syncedExtraction.employer,
    currentTitle: isMissingField(syncedExtraction.position) ? result.parsed.currentTitle : syncedExtraction.position,
    yearsExperience: Number(syncedExtraction.years.replace(/[^\d.]/g, "")) || result.parsed.yearsExperience,
  };

  return {
    parsed: synced,
    extraction: syncedExtraction,
    analysis: analyzeParsedCv(synced),
    extractionMetadata: result.extractionMetadata,
  };
}

function employeeToParsedCv(emp: Employee): ParsedCv {
  const extraction = emp.extraction ?? buildExtraction({
    name: emp.name,
    currentTitle: emp.currentTitle,
    currentEmployer: emp.currentEmployer,
    department: emp.department,
    yearsExperience: emp.yearsExperience,
    certifications: emp.certifications,
    rawText: emp.rawText,
  });

  return {
    name: emp.name,
    email: emp.email,
    phone: emp.phone,
    location: emp.location,
    currentTitle: isMissingField(extraction.position) ? emp.currentTitle : extraction.position,
    currentEmployer: isMissingField(extraction.employer) ? emp.currentEmployer : extraction.employer,
    department: emp.department,
    seniority: emp.seniority,
    yearsExperience: emp.yearsExperience,
    education: emp.education,
    certifications: emp.certifications,
    languages: emp.languages,
    skills: emp.skills,
    extraction,
  };
}

/** Recompute role-fit, TNA, and skills from the latest CV/profile signals. */
export function refreshEmployeeAnalysis(emp: Employee): Employee {
  let profile: ParsedCv;

  if (emp.rawText?.trim() && emp.rawText.length > 80) {
    const parsed = analyzeCvFromText(emp.rawText).parsed;
    profile = {
      ...parsed,
      name: parsed.name || emp.name,
      department: emp.department,
      seniority: emp.seniority,
      yearsExperience: emp.yearsExperience || parsed.yearsExperience,
      certifications: emp.certifications.length ? emp.certifications : parsed.certifications,
      education: emp.education.length ? emp.education : parsed.education,
      languages: emp.languages.length ? emp.languages : parsed.languages,
    };
  } else {
    profile = employeeToParsedCv(emp);
  }

  const enriched = prepareAnalysisProfile(profile);
  return {
    ...emp,
    skills: enriched.skills,
    analysis: analyzeParsedCv(enriched),
  };
}

/** Re-run extraction sheet logic from stored employee data. */
export function extractionRowFromEmployee(emp: Employee): ExtractionRow {
  if (emp.extraction) {
    const row = extractionWithReviewFixes(emp.extraction, emp.extractionReview);
    const name = preferValidSheetName(
      row,
      {
        name: emp.name,
        email: emp.email,
      } as ParsedCv,
      emp.rawText ?? "",
      emp.fileName,
    );
    return { ...row, name: name || emp.name || row.name };
  }

  if (emp.rawText?.trim()) {
    const parsed = parseCvText(emp.rawText);
    const extraction = parsed.extraction!;
    const name = resolveCandidateName(extraction, { ...parsed, email: emp.email ?? parsed.email }, emp.rawText);
    return { ...extraction, name };
  }

  const resolvedName = emp.name;
  const rebuilt = buildExtraction({
    name: resolvedName,
    currentTitle: emp.currentTitle,
    currentEmployer: emp.currentEmployer,
    department: emp.department,
    yearsExperience: emp.yearsExperience,
    certifications: emp.certifications,
    rawText: emp.rawText,
  });
  return { ...rebuilt, name: resolvedName };
}

export function employeeFieldsFromAnalysis(
  result: CvAnalysisResult,
  text: string,
  fileName: string,
  id: string,
  source: Employee["source"],
): Omit<Employee, "createdAt" | "updatedAt"> {
  const { parsed, extraction, analysis } = result;
  const name = preferValidSheetName(extraction, parsed, text, fileName);
  return {
    id,
    source,
    name,
    email: parsed.email,
    phone: parsed.phone,
    location: parsed.location,
    currentTitle: parsed.currentTitle,
    currentEmployer: parsed.currentEmployer,
    department: parsed.department,
    seniority: parsed.seniority,
    yearsExperience: parsed.yearsExperience,
    education: parsed.education,
    certifications: parsed.certifications,
    languages: parsed.languages,
    rawText: text.slice(0, 20000),
    fileName,
    skills: parsed.skills,
    analysis,
    extraction: { ...extraction, name },
    extractionMetadata: result.extractionMetadata ?? parsed.extractionMetadata,
  };
}
