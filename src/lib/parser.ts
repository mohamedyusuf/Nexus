import { SKILL_TAXONOMY } from "./framework";
import { EXPERIENCE_AS_OF, buildExtraction, extractYearsOfExperience } from "./extraction";
import type { ExtractionRow } from "./extraction";
import { cleanPersonName, isIdToken } from "./person-name";
import type { Department, Seniority, SkillScore } from "./types";

export interface ParsedCv {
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
  skills: SkillScore[];
  extraction?: ExtractionRow;
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+?20[\s-]?)?(?:0)?1[0-9][\s-]?\d{3}[\s-]?\d{4}/;
const YEAR_RANGE_RE = /(\d{4})\s*[–\-to]+\s*(?:present|current|\d{4})/gi;

const TITLE_HINTS: { match: RegExp; title: string; seniority: Seniority; department: Department }[] = [
  { match: /head of quality|head of qc|head of quality control/i, title: "Head of Quality Control & Agile Delivery", seniority: "Head", department: "Quality Assurance" },
  { match: /qa team lead|test lead|quality control team leader/i, title: "QA Team Lead", seniority: "Lead", department: "Quality Assurance" },
  { match: /senior quality control|senior software tester|senior qa|quality control engineer/i, title: "Senior Quality Control Engineer", seniority: "Senior", department: "Quality Assurance" },
  { match: /software test engineer|software testing engineer|qa engineer|quality assurance engineer/i, title: "Software Test Engineer", seniority: "Mid", department: "Quality Assurance" },
  { match: /credit analyst/i, title: "Credit Analyst", seniority: "Mid", department: "Credit Risk" },
  { match: /aml|kyc officer|compliance officer/i, title: "AML / Compliance Officer", seniority: "Mid", department: "Compliance & AML" },
  { match: /retail|branch manager|relationship officer/i, title: "Retail Banking Officer", seniority: "Mid", department: "Retail Banking" },
  { match: /treasury/i, title: "Treasury Analyst", seniority: "Mid", department: "Treasury & Markets" },
  { match: /cyber|information security/i, title: "Cybersecurity Analyst", seniority: "Mid", department: "Cybersecurity" },
  { match: /business intelligence|data engineer/i, title: "Business Intelligence Analyst", seniority: "Mid", department: "Information Technology" },
  { match: /data analyst|data scientist/i, title: "Data Analyst", seniority: "Mid", department: "Data & Analytics" },
  { match: /accountant|accounting/i, title: "Finance Analyst", seniority: "Mid", department: "Finance & Accounting" },
];

function unique(items: string[]) {
  return [...new Set(items.map((s) => s.trim()).filter(Boolean))];
}

function inferYears(text: string): number {
  const years = [...text.matchAll(/\b(19|20)\d{2}\b/g)].map((m) => Number(m[0]));
  if (years.length >= 2) {
    const span = Math.max(...years) - Math.min(...years);
    if (span > 0 && span < 45) return Math.min(span, 30);
  }
  const ranges = [...text.matchAll(YEAR_RANGE_RE)];
  if (ranges.length) {
    const start = Math.min(...ranges.map((r) => Number(r[1])));
    return Math.min(Math.max(EXPERIENCE_AS_OF.getFullYear() - start, 1), 30);
  }
  return 2;
}

const HEADING_RE =
  /experience|education|summary|profile|skills|certif|contact|project|language|professional|technical|work history|additional|email|phone|location|linkedin|github|nationality/i;
const TITLE_STOP =
  /^(software|engineer|tester|quality|head|analyst|officer|manager|developer|specialist|lead|senior|junior|control|assurance|testing)$/i;
const NAME_BAN =
  /banking|insurtech|fintech|digital|quality|control|agile|delivery|government|healthcare|tools|technologies|core skills|azure|devops|selenium|python|java/i;

function nameFromLinkedin(text: string): string | null {
  const slug = text.match(/linkedin\.com\/in\/([a-z0-9-]+)/i)?.[1];
  if (!slug) return null;
  const cleaned = cleanPersonName(slug.replace(/-/g, " "));
  return cleaned.split(" ").length >= 2 ? cleaned : null;
}

function nameFromEmail(email?: string): string | null {
  if (!email) return null;
  const local = email.split("@")[0] ?? "";
  const cleaned = cleanPersonName(local.replace(/[._]+/g, " "));
  return cleaned.split(" ").length >= 2 ? cleaned : null;
}

function nameFromFileName(fileName?: string): string | null {
  if (!fileName) return null;
  const cleaned = cleanPersonName(fileName);
  return cleaned.split(" ").length >= 2 ? cleaned : null;
}

function nameFromLine(line: string): string | null {
  if (HEADING_RE.test(line) || NAME_BAN.test(line) || EMAIL_RE.test(line)) return null;
  const compact = line.replace(/\s+/g, "");
  if (compact.length < 5 || /^(tools|email|phone|skills)$/i.test(compact)) return null;
  const parts = line.split(/\s+/).filter(Boolean);
  if (parts.filter((p) => p.length <= 1).length >= 2) return null;
  const nameParts: string[] = [];
  for (const part of parts) {
    if (TITLE_STOP.test(part)) break;
    if (isIdToken(part)) continue;
    if (!/^[A-Z][a-zA-Z.'-]*$/.test(part) && !/^[A-Z]\.$/.test(part)) break;
    nameParts.push(part);
  }
  const cleaned = cleanPersonName(nameParts.join(" "));
  return cleaned.split(" ").length >= 2 && cleaned.split(" ").length <= 5 ? cleaned : null;
}

function inferIdentity(
  text: string,
  fileName?: string,
): Pick<ParsedCv, "name" | "email" | "phone" | "location"> {
  const email = text.match(EMAIL_RE)?.[0];
  const phone = text.match(PHONE_RE)?.[0]?.replace(/\s+/g, " ");
  const location =
    text.match(/\b(Cairo|Giza|Alexandria|Riyadh|Jeddah|Dubai|Abu Dhabi|Egypt|KSA|Saudi Arabia)[^\n,]{0,24}/i)?.[0];

  const labeled = text.match(/(?:^|\n)\s*(?:name|full name)\s*[:\-]\s*([A-Za-z][A-Za-z .'-]{3,60})/i)?.[1];
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l && l.length < 90)
    .slice(0, 20);

  let headerName = lines.map(nameFromLine).find(Boolean) ?? null;
  if (headerName) {
    const idx = lines.findIndex((l) => nameFromLine(l) === headerName);
    const next = lines[idx + 1] ?? "";
    if (
      /^[A-Z][a-zA-Z.'-]{2,24}$/.test(next) &&
      !HEADING_RE.test(next) &&
      !NAME_BAN.test(next) &&
      !TITLE_STOP.test(next) &&
      !isIdToken(next)
    ) {
      headerName = cleanPersonName(`${headerName} ${next}`);
    }
  }

  const name =
    cleanPersonName(labeled) ||
    headerName ||
    nameFromLinkedin(text) ||
    nameFromEmail(email) ||
    nameFromFileName(fileName) ||
    "Unknown Candidate";

  return { name, email, phone, location };
}

function inferRole(text: string): Pick<ParsedCv, "currentTitle" | "seniority" | "department" | "currentEmployer"> {
  const scope = text.slice(0, 1400);
  for (const hint of TITLE_HINTS) {
    if (hint.match.test(scope)) {
      const employer = text.match(
        /\b(Suez Canal Bank|National Bank of Egypt|Rasan|THIQAH|Path Solutions|IST Networks|Genux Soft|AlameenSoft)\b/i,
      )?.[0];
      return {
        currentTitle: hint.title,
        seniority: hint.seniority,
        department: hint.department,
        currentEmployer: employer,
      };
    }
  }
  return {
    currentTitle: "Banking Professional",
    seniority: "Mid",
    department: "Digital Banking",
  };
}

function extractList(text: string, heading: RegExp, limit = 8, maxLen = 140, window = 900): string[] {
  const idx = text.search(heading);
  if (idx < 0) return [];
  const slice = text.slice(idx, idx + window);
  const cut = slice.search(/\n(?:education|languages?|skills|projects?|experience)\b/i);
  const body = cut > 30 ? slice.slice(0, cut) : slice;
  return unique(
    body
      .split(/\n|•|/)
      .map((s) => s.replace(/^[^A-Za-z]+/, "").trim())
      .filter((s) => s.length > 8 && s.length < maxLen && !heading.test(s)),
  ).slice(0, limit);
}

function extractSkills(text: string): SkillScore[] {
  const lower = text.toLowerCase();
  const skills: SkillScore[] = [];

  for (const def of SKILL_TAXONOMY) {
    const hit = def.aliases.find((alias) => lower.includes(alias.toLowerCase()));
    if (!hit) continue;
    const occurrences = def.aliases.reduce((acc, alias) => {
      const re = new RegExp(alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      return acc + (lower.match(re)?.length ?? 0);
    }, 0);
    const level = Math.min(5, Math.max(2, 2 + Math.round(occurrences / 2)));
    skills.push({
      name: def.name,
      category: def.category,
      level,
      evidence: `Mentioned as “${hit}” (${occurrences} signal${occurrences === 1 ? "" : "s"}).`,
      source: "extracted",
    });
  }

  return skills.sort((a, b) => b.level - a.level);
}

export function parseCvText(text: string, fileName?: string): ParsedCv {
  const identity = inferIdentity(text, fileName);
  const role = inferRole(text);
  const education = extractList(text, /education/i, 6);
  const certifications = extractList(
    text,
    /(?:^|\n)\s*(?:certificates?|certifications?|courses\s*&\s*certificates?)\b/i,
    30,
    400,
    1800,
  );
  const languages = unique(
    [
      /arabic/i.test(text) ? "Arabic" : "",
      /english/i.test(text) ? "English" : "",
      /french/i.test(text) ? "French" : "",
    ].filter(Boolean),
  );
  const yearsExperience = extractYearsOfExperience(text, inferYears(text));
  const parsed: ParsedCv = {
    ...identity,
    ...role,
    yearsExperience,
    education: education.length ? education : ["Degree details extracted from CV narrative"],
    certifications,
    languages: languages.length ? languages : ["English"],
    skills: extractSkills(text),
    extraction: {
      name: identity.name,
      employer: role.currentEmployer || "N/A",
      department: role.department,
      position: role.currentTitle,
      years: `${yearsExperience.toFixed(1)} Years`,
      training: "N/A",
    },
  };
  parsed.extraction = buildExtraction({
    name: parsed.name,
    currentTitle: parsed.currentTitle,
    currentEmployer: parsed.currentEmployer,
    department: parsed.department,
    yearsExperience: parsed.yearsExperience,
    certifications: parsed.certifications,
    rawText: text,
  });
  parsed.currentEmployer = parsed.extraction.employer === "N/A" ? parsed.currentEmployer : parsed.extraction.employer;
  parsed.currentTitle = parsed.extraction.position === "N/A" ? parsed.currentTitle : parsed.extraction.position;
  parsed.yearsExperience = Number(parsed.extraction.years.replace(/[^\d.]/g, "")) || parsed.yearsExperience;
  return parsed;
}

export async function extractTextFromFile(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLowerCase();

  if (name.endsWith(".txt")) {
    return buffer.toString("utf8");
  }

  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  if (name.endsWith(".pdf")) {
    const { extractText } = await import("unpdf");
    const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
    return text;
  }

  throw new Error("Unsupported file type. Upload PDF, DOCX, or TXT.");
}
