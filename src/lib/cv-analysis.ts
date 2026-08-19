import { analyzeParsedCv, prepareAnalysisProfile } from "./analyzer";
import { buildExtraction, type ExtractionRow } from "./extraction";
import { inferPersonName, parseCvText, type ParsedCv } from "./parser";
import type { AnalysisResult, Employee } from "./types";

export type CvAnalysisResult = {
  parsed: ParsedCv;
  extraction: ExtractionRow;
  analysis: AnalysisResult;
};

/** Single pipeline: raw CV text → profile, extraction sheet row, and workforce analysis. */
export function analyzeCvFromText(text: string, fileName?: string): CvAnalysisResult {
  const parsed = parseCvText(text, fileName);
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
      fileName,
    });

  const synced: ParsedCv = {
    ...parsed,
    extraction,
    currentEmployer: extraction.employer === "N/A" ? parsed.currentEmployer : extraction.employer,
    currentTitle: extraction.position === "N/A" ? parsed.currentTitle : extraction.position,
    yearsExperience: Number(extraction.years.replace(/[^\d.]/g, "")) || parsed.yearsExperience,
  };

  return {
    parsed: synced,
    extraction,
    analysis: analyzeParsedCv(synced),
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
    fileName: emp.fileName,
  });

  return {
    name: emp.name,
    email: emp.email,
    phone: emp.phone,
    location: emp.location,
    currentTitle: extraction.position !== "N/A" ? extraction.position : emp.currentTitle,
    currentEmployer: extraction.employer !== "N/A" ? extraction.employer : emp.currentEmployer,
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
    const parsed = analyzeCvFromText(emp.rawText, emp.fileName).parsed;
    profile = {
      ...parsed,
      name: emp.name || parsed.name,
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

/** Re-run extraction sheet logic from stored employee data (uses latest parser rules). */
export function extractionRowFromEmployee(emp: Employee): ExtractionRow {
  const fileName = emp.fileName?.split("/").pop();
  const resolvedName = inferPersonName(emp.rawText, fileName) || emp.name;

  if (emp.rawText?.trim()) {
    const rebuilt = buildExtraction({
      name: resolvedName,
      currentTitle: emp.currentTitle,
      currentEmployer: emp.currentEmployer,
      department: emp.department,
      yearsExperience: emp.yearsExperience,
      certifications: emp.certifications,
      rawText: emp.rawText,
      fileName: emp.fileName,
    });
    return { ...rebuilt, name: resolvedName || rebuilt.name };
  }

  if (emp.extraction) {
    return { ...emp.extraction, name: resolvedName || emp.extraction.name };
  }

  const rebuilt = buildExtraction({
    name: resolvedName,
    currentTitle: emp.currentTitle,
    currentEmployer: emp.currentEmployer,
    department: emp.department,
    yearsExperience: emp.yearsExperience,
    certifications: emp.certifications,
    rawText: emp.rawText,
    fileName: emp.fileName,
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
  return {
    id,
    source,
    name: parsed.name,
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
    extraction,
  };
}
