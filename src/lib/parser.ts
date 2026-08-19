import { spawnSync } from "child_process";
import { unlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { SKILL_TAXONOMY } from "./framework";
import { EXPERIENCE_AS_OF, buildExtraction, extractYearsOfExperience } from "./extraction";
import type { ExtractionRow } from "./extraction";
import { cleanPersonName, isIdToken, isLikelyPersonName, nameFromEmailLocal, nameFromFileName, normalizeNameLine, pickBestPersonName } from "./person-name";
import { enhanceExtractionWithLlm } from "./llm-extraction";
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
  /^(software|engineer|tester|quality|head|analyst|officer|manager|developer|specialist|lead|senior|junior|control|assurance|testing|leader|director|supervisor|consultant|banker|coordinator|representative|administrator|executive|assistant|accountant|intern|trainee|finance|operations|trade|customer|service|personal|professional|banking|sales|marketing|processor|team|avp|cpa)$/i;
const LINE_REJECT =
  /\b(manager|leader|officer|analyst|developer|engineer|banker|consultant|supervisor|director|head|finance|operations|trade|customer|service|professional|summary|degree|canal|university|bank|experience|objective|results|driven|seeking|graduate|bachelor|master|accountant|specialist|coordinator|representative|administrator|executive|assistant|intern|trainee|processor|team head|date of birth|d\.?o\.?b|processed|standby|letters|handled|delivered|managed|commercial|international|exceeding|ensuring|collaborated|identified|resolved|validated|demonstrated|expert|sector|monthly|annually)\b/i;

function nameFromLinkedin(text: string): string | null {
  const slug = text.match(/linkedin\.com\/in\/([a-z0-9-]+)/i)?.[1];
  if (!slug) return null;
  const cleaned = cleanPersonName(slug.replace(/-/g, " "));
  return isLikelyPersonName(cleaned) ? cleaned : null;
}

function nameFromLine(line: string): string | null {
  const normalized = normalizeNameLine(line);
  if (normalized.length > 70) return null;
  if (EMAIL_RE.test(line) || PHONE_RE.test(line)) return null;
  if (/^(objective|education|experience|skills|summary|professional|personal information|certifications?|training|work history|during|seeking|managing|handling|exceeding|open|navigate|property|tailored|i am)\b/i.test(normalized)) return null;
  if (/\b(of|with|from|into|over|under|between|within|across|through|during|after|before|description|opportunity|tenure|insurance|achievement|solutions|complaints|branch|targets|speed|accuracy|million|annually)\b/i.test(normalized)) return null;
  if (/,\s*(cairo|giza|alexandria|egypt|mohandessin|helio)/i.test(line)) return null;
  const rawWords = normalized.split(/\s+/).filter(Boolean);
  if (rawWords.length > 8) return null;

  const parts = normalized.split(/\s+/).filter(Boolean);
  if (parts.filter((p) => p.length <= 1).length >= 2) return null;
  const nameParts: string[] = [];
  for (const part of parts) {
    if (TITLE_STOP.test(part)) break;
    if (isIdToken(part)) continue;
    if (!/^[A-Za-z][a-zA-Z.'-]*$/.test(part) && !/^[A-Z]\.$/.test(part)) break;
    nameParts.push(part);
  }
  const cleaned = cleanPersonName(nameParts.join(" "));
  if (!cleaned || LINE_REJECT.test(cleaned)) return null;
  return isLikelyPersonName(cleaned) ? cleaned : null;
}

function bestHeaderName(lines: string[]): string | null {
  let bestScore = -1;
  let bestName: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    const candidate = nameFromLine(lines[i]);
    if (!candidate) continue;
    const parts = candidate.split(/\s+/).filter(Boolean).length;
    const positionBonus = i <= 2 ? 18 - i * 2 : Math.max(0, 6 - Math.floor(i / 2));
    const score = parts * 3 + positionBonus;
    if (score > bestScore) {
      bestScore = score;
      bestName = candidate;
    }
  }
  return bestName;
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
    .slice(0, 25);

  let headerName = bestHeaderName(lines);
  const headerIdx = headerName ? lines.findIndex((l) => nameFromLine(l) === headerName) : -1;
  const fileCandidate = nameFromFileName(fileName);
  if (fileCandidate && headerIdx > 10 && !labeled) {
    headerName = fileCandidate;
  }
  if (headerName) {
    const idx = headerIdx >= 0 ? headerIdx : lines.findIndex((l) => nameFromLine(l) === headerName);
    const next = lines[idx + 1] ?? "";
    if (
      /^[A-Z][a-zA-Z.'-]{2,24}$/.test(next) &&
      !HEADING_RE.test(next) &&
      !LINE_REJECT.test(next) &&
      !TITLE_STOP.test(next) &&
      !isIdToken(next)
    ) {
      const merged = cleanPersonName(`${headerName} ${next}`);
      if (isLikelyPersonName(merged)) headerName = merged;
    }
  }

  const labeledClean = labeled ? cleanPersonName(labeled) : null;
  const name = pickBestPersonName(
    [
      labeledClean,
      headerName,
      nameFromFileName(fileName),
      nameFromEmailLocal(email),
      nameFromLinkedin(text),
    ],
    ["labeled", "header", "filename", "email", "linkedin"],
  );

  return { name, email, phone, location };
}

export function inferPersonName(text: string, fileName?: string): string {
  return inferIdentity(text, fileName).name;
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
    /(?:^|\n)\s*(?:certificates?|certifications?|courses?(?:\s*(?:&|and)\s*(?:training|certificates?|certifications?))?|certifications?\s*(?:&|and)\s*courses?)\s*:?\b/i,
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
    fileName,
  });
  parsed.currentEmployer = parsed.extraction.employer === "N/A" ? parsed.currentEmployer : parsed.extraction.employer;
  parsed.currentTitle = parsed.extraction.position === "N/A" ? parsed.currentTitle : parsed.extraction.position;
  parsed.yearsExperience = Number(parsed.extraction.years.replace(/[^\d.]/g, "")) || parsed.yearsExperience;
  return parsed;
}

export async function parseCvTextAsync(
  text: string,
  fileName?: string,
): Promise<ParsedCv & { llmEnhanced?: boolean; llmError?: string }> {
  const parsed = parseCvText(text, fileName);
  if (!parsed.extraction) return parsed;

  const { row, llmEnhanced, error } = await enhanceExtractionWithLlm(text, fileName, parsed.extraction);
  parsed.extraction = row;
  parsed.name = row.name;
  if (row.employer !== "N/A") parsed.currentEmployer = row.employer;
  if (row.position !== "N/A") parsed.currentTitle = row.position;
  parsed.yearsExperience = Number(row.years.replace(/[^\d.]/g, "")) || parsed.yearsExperience;

  return { ...parsed, llmEnhanced, llmError: error };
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

  if (name.endsWith(".doc")) {
    const tmp = path.join(tmpdir(), `nexus-cv-${Date.now()}.doc`);
    writeFileSync(tmp, buffer);
    try {
      const converted = spawnSync("textutil", ["-convert", "txt", "-stdout", tmp], { encoding: "utf8" });
      if (converted.status === 0 && converted.stdout.trim()) return converted.stdout;
    } finally {
      try {
        unlinkSync(tmp);
      } catch {
        /* ignore */
      }
    }
    throw new Error("Could not read .doc file. Save as PDF or DOCX and re-upload.");
  }

  if (name.endsWith(".pdf")) {
    const { extractText } = await import("unpdf");
    const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
    return text;
  }

  throw new Error("Unsupported file type. Upload PDF, DOCX, DOC, or TXT.");
}
