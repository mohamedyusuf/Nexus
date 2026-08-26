/**
 * Nexus v3 section-aware CV parsing — mandatory section detection before field extraction.
 */

export type CvSection =
  | "header"
  | "summary"
  | "experience"
  | "education"
  | "certifications"
  | "training"
  | "skills"
  | "languages"
  | "projects"
  | "volunteering"
  | "references"
  | "other";

export type SectionSpan = {
  section: CvSection;
  label: string;
  start: number;
  end: number;
};

const SECTION_PATTERNS: { section: CvSection; pattern: RegExp }[] = [
  { section: "summary", pattern: /(?:^|\n)\s*(?:professional summary|profile summary|career summary|summary|objective)\s*:?\s*\n/im },
  { section: "experience", pattern: /(?:^|\n)\s*(?:professional experience|work experience|employment history|career history|experience)\s*:?\s*\n/im },
  { section: "education", pattern: /(?:^|\n)\s*(?:education|academic background|qualifications|educational background)\s*:?\s*\n/im },
  { section: "certifications", pattern: /(?:^|\n)\s*(?:certifications?|licenses?\s*(?:&|and)\s*certifications?)\s*:?\s*\n/im },
  { section: "training", pattern: /(?:^|\n)\s*(?:training(?:\s+programs?)?|professional development|courses?\s*(?:&|and)\s*certifications?)\s*:?\s*\n/im },
  { section: "skills", pattern: /(?:^|\n)\s*(?:skills|key skills|technical skills|core competencies)\s*:?\s*\n/im },
  { section: "languages", pattern: /(?:^|\n)\s*(?:languages?)\s*:?\s*\n/im },
  { section: "projects", pattern: /(?:^|\n)\s*(?:projects?)\s*:?\s*\n/im },
  { section: "volunteering", pattern: /(?:^|\n)\s*(?:volunteer|extracurricular|student activities?)\s*:?\s*\n/im },
  { section: "references", pattern: /(?:^|\n)\s*(?:references?)\s*:?\s*\n/im },
];

/** Detect CV section boundaries for provenance and extraction boundaries. */
export function detectCvSections(text: string): SectionSpan[] {
  const normalized = text.replace(/\r\n/g, "\n");
  const hits: SectionSpan[] = [];

  for (const { section, pattern } of SECTION_PATTERNS) {
    const match = pattern.exec(normalized);
    if (match && match.index !== undefined) {
      hits.push({
        section,
        label: match[0].trim(),
        start: match.index,
        end: normalized.length,
      });
    }
  }

  hits.sort((a, b) => a.start - b.start);
  for (let i = 0; i < hits.length - 1; i++) {
    hits[i].end = hits[i + 1].start;
  }

  const headerEnd = hits.length ? hits[0].start : Math.min(normalized.length, 1200);
  if (headerEnd > 40) {
    hits.unshift({ section: "header", label: "Header / Personal Information", start: 0, end: headerEnd });
  }

  if (!hits.length) {
    hits.push({ section: "other", label: "Document", start: 0, end: normalized.length });
  }

  return hits;
}

export function sectionAtOffset(sections: SectionSpan[], offset: number): CvSection {
  for (const span of sections) {
    if (offset >= span.start && offset < span.end) return span.section;
  }
  return "other";
}

export function sectionLabel(section: CvSection): string {
  const labels: Record<CvSection, string> = {
    header: "Header / Personal Information",
    summary: "Professional Summary",
    experience: "Professional Experience",
    education: "Education",
    certifications: "Certifications",
    training: "Training / Professional Development",
    skills: "Skills",
    languages: "Languages",
    projects: "Projects",
    volunteering: "Volunteering / Student Activities",
    references: "References",
    other: "Other",
  };
  return labels[section];
}

/** Extract explicit department / business unit from experience or header (v3 priority #1). */
export function extractExplicitDepartment(text: string): string | null {
  const patterns = [
    /(?:^|\n)\s*(?:department|dept\.?|business unit|division|unit)\s*[:\-–—]\s*([^\n|]{3,80})/im,
    /(?:^|\n)\s*((?:retail|corporate|sme|branch|treasury|risk|compliance|hr|finance|operations|it|digital)\s+(?:banking|department|division|unit|segment))\b/im,
    /\b((?:large corporate|institutional banking|retail banking|sme banking|branch operations|trade finance|digital banking)[^.\n|]{0,40})/im,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    const val = m?.[1]?.replace(/\s+/g, " ").trim();
    if (val && val.length >= 3 && val.length <= 80) return val;
  }
  return null;
}
