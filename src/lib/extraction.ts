import { cleanPersonName } from "./person-name";

export interface ExtractionRow {
  name: string;
  employer: string;
  department: string;
  position: string;
  years: string;
  training: string;
}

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

const EMPLOYERS = [
  "Commercial International Bank",
  "National Bank of Egypt",
  "National Bank of Kuwait",
  "Abu Dhabi Islamic Bank",
  "First Abu Dhabi Bank",
  "Banque du Caire",
  "Banque Du Caire",
  "HSBC Bank Egypt",
  "HSBC Bank EGYPT",
  "Emirates NBD",
  "Suez Canal Bank",
  "Misr Life Insurance",
  "QNB Alahli",
  "Banque Misr",
  "Bank NXT",
  "FABMISR",
  "FAB MISR",
  "Path Solutions",
  "IST Networks",
  "Matouk Bassiouny",
  "Wondermuse",
  "Waseela",
  "Allianz",
  "NOK Human Capital",
  "Hana Fahim Hospital",
  "Information Technology Institute",
  "THIQAH",
  "Rasan",
  "Genux Soft",
  "AlameenSoft",
  "Alex Bank",
  "CIB",
  "NBK",
  "ADIB",
  "NBE",
  "HSBC",
  "GAFI",
  "Fawry",
  "Paymob",
  "Vodafone Egypt",
  "IBM Egypt",
  "ITWorx",
  "EFinance",
  "Teleperformance",
  "Infinix",
  "Infinix Smartphone Company",
  "Global Brands Group",
  "SecureMisr",
  "Orange Egypt",
  "Etisalat",
  "Valeo",
  "Dell",
  "Amazon",
  "Microsoft",
  "PwC",
  "KPMG",
  "EY",
  "Deloitte",
  "QNB",
  "Bank Du Caire",
  "Banque Du Caire",
  "CORPLEASE",
  "CorpLease",
  "Arab Bank",
];

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8,
  september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

function unique(items: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/** Talent-analyst as-of date for all tenure calculations. */
export const EXPERIENCE_AS_OF = new Date(2026, 6, 9);

const TITLE_RE =
  /\b(manager|officer|analyst|engineer|specialist|lead|head|director|representative|coordinator|teller|accountant|tester|developer|consultant|associate|supervisor|banker|architect)\b/i;

const LOCATION_HINT = /\b(new cairo|cairo|giza|alexandria|egypt|remote|dubai|riyadh|jeddah|london)\b/i;

const JOB_BULLET = /^[-•*]\s|^(led|developed|created|engineered|implemented|utilized|conducted|monitored|analyzed|designed|oversaw|partner|reduced|supported|provided|addressed|evaluated|collaborat|architect scalable|oversee dashboard|drive automation|mentor analysts|enhance stakeholder|creation of)\b/i;

export function normalizeCvText(text: string): string {
  return text
    .replace(/\u00a0/g, " ")
    .replace(/([A-Za-z]);([A-Za-z])/g, "$1ti$2")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d{4}\b)/g, "$1 $2")
    .replace(/\b(till now|till date|until now|up to now|to date|upto now|ongoing|recent)\.?\b/gi, "Present")
    .replace(/[–—]/g, "-")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n");
}

const RANGE_RE =
  /((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{1,2})[/\s.-]+\d{4}|\b(?:19|20)\d{2}\b)\s*(?:[-–—]|to)\s*((?:present|current|now|till now|till date|to date|recent|ongoing)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{1,2})[/\s.-]+\d{4}|\b(?:19|20)\d{2}\b)/gi;

export const EXTRACTION_BATCH_SIZE = 15;

const EXCLUDED_ROLE =
  /\b(?:summer\s+|university\s+|student\s+|graduate\s+)?intern(?:ship)?s?\b|\bteaching assistant\b|\bresearch assistant\b|\bsummer training\b|\btrainee student\b/i;

const ACADEMIC_TRAINING =
  /bachelor|master'?s|\bmba\b|\bphd\b|b\.sc|\bbsc\b|m\.sc|\bmsc\b|faculty|high school|thanaweya|university degree|graduation project|\biti ptp\b/i;

const PROFESSIONAL_CERT =
  /certified|certificate|certification|nanodegree|coursera|udemy|datacamp|linkedin learning|udacity|\bedx\b|licensed|licence|credential|\bistqb\b|\bcisi\b|\bcoso\b|\bcisa\b|\bcism\b|\bcissp\b|\bcfa\b|\bfrm\b|\bpmp\b|\bitil\b|prince2|iso\s?\d|\baml\b|\bfatca\b|\bkyc\b|six sigma|\bscrum\b|\baws\b|\bazure\b|\boracle\b|\bcisco\b|\bebi\b|\bifrs\b|\bacca\b|\bcia\b|\bcma\b|\btoefl\b|\bielts\b|power bi|sql server|google data|professional diploma/i;

const CERT_ISSUER = /udemy|coursera|datacamp|linkedin|udacity|\bedx\b|ebi|google|aws|microsoft|oracle|huawei|hackerrank|hacker rank|nanodegree|global knowledge|next academy/i;

function parseDateToken(token: string, asOf = EXPERIENCE_AS_OF): Date | null {
  const t = token.trim().replace(/,/g, " ").replace(/\.$/, "");
  if (/^(present|current|now|till now|till date|to date|recent|ongoing)$/i.test(t)) return asOf;
  const my = t.match(/([A-Za-z]{3,9}|\d{1,2})[/\s.-]+(\d{4})/);
  if (my) {
    const monthToken = my[1].toLowerCase();
    const year = Number(my[2]);
    const month = MONTHS[monthToken] ?? (Number(monthToken) >= 1 && Number(monthToken) <= 12 ? Number(monthToken) - 1 : 0);
    const date = new Date(year, month, 1);
    return date > asOf ? asOf : date;
  }
  const y = t.match(/^(19|20)\d{2}$/);
  if (y) {
    const date = new Date(Number(y[0]), 0, 1);
    return date > asOf ? asOf : date;
  }
  return null;
}

function section(text: string, heading: RegExp, nextHeading: RegExp): string {
  const start = text.search(heading);
  if (start < 0) return "";
  const rest = text.slice(start);
  const cut = rest.search(nextHeading);
  return cut > 20 ? rest.slice(0, cut) : rest.slice(0, 4000);
}

function experienceBlock(text: string): string {
  return section(
    text,
    /professional experience|work experience|employment history|(?:\n|\A)experience\b/i,
    /\n(?:education|academic|languages)\b/i,
  );
}

function mergeIntervals(intervals: { start: number; end: number }[]): number {
  if (!intervals.length) return 0;
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [sorted[0]];
  for (const next of sorted.slice(1)) {
    const last = merged[merged.length - 1];
    if (next.start <= last.end) last.end = Math.max(last.end, next.end);
    else merged.push({ ...next });
  }
  const ms = merged.reduce((sum, i) => sum + Math.max(0, i.end - i.start), 0);
  return ms / (365.25 * 24 * 60 * 60 * 1000);
}

export function extractYearsOfExperience(text: string, fallback = 0): number {
  const body = experienceBlock(normalizeCvText(text)) || normalizeCvText(text);
  const intervals: { start: number; end: number }[] = [];

  for (const match of body.matchAll(RANGE_RE)) {
    const start = parseDateToken(match[1]);
    const end = parseDateToken(match[2]);
    if (!start || !end || end.getTime() < start.getTime()) continue;
    const idx = match.index ?? 0;
    const snippet = body.slice(Math.max(0, idx - 160), Math.min(body.length, idx + (match[0].length + 220)));
    if (EXCLUDED_ROLE.test(snippet)) continue;
    intervals.push({ start: start.getTime(), end: end.getTime() });
  }

  const summed = mergeIntervals(intervals);
  if (summed > 0) return Math.max(0.1, Math.round(summed * 10) / 10);

  const stated = [...text.matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*years?(?:\s+in|\s+of)?(?:\s+professional)?(?:\s+(?:experience|qa|quality|leadership|banking))?/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => n >= 0.1 && n < 45);
  if (stated.length) return Math.round(Math.max(...stated) * 10) / 10;
  return Math.round((fallback || 0) * 10) / 10;
}

export function formatYears(years: number): string {
  if (!years) return "0.0 Years";
  return `${years.toFixed(1)} Years`;
}

export function extractEmployer(text: string, fallback?: string): string {
  const normalized = normalizeCvText(text);
  const block = experienceBlock(normalized) || normalized;
  const lines = block
    .split(/\n+/)
    .map((line) => line.replace(/^[-–—•\s]+/, "").replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 1 && !/^(professional experience|work experience|employment history|experience):?$/i.test(line));

  const pickKnown = (hay: string) => {
    let best: { label: string; index: number } | null = null;
    for (const name of EMPLOYERS) {
      if (/^information technology institute$/i.test(name)) continue;
      const re = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      const index = hay.search(re);
      if (index < 0) continue;
      if (!best || index < best.index) best = { label: normalizeEmployer(name), index };
    }
    return best?.label;
  };

  const fromLine = (raw?: string) => {
    if (!raw) return "";
    const company = cleanCompany(raw);
    if (!company || company.length < 3 || company.length > 80) return "";
    if (/^(job description|responsibilit|profile|summary|experience|education|duties|key achievements)\b/i.test(company)) {
      return "";
    }
    if (/\bsector\b/i.test(company)) return "";
    if (/^\(?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)/i.test(company)) {
      return "";
    }
    if (TITLE_RE.test(company) && !/\b(bank|company|group|solutions|institute|hospital)\b/i.test(company)) return "";
    if (JOB_BULLET.test(company) || /@/.test(company)) return "";
    return company;
  };

  const presentIdx = lines.findIndex(
    (line) => /\b(present|current|now)\b/i.test(line) && !EXCLUDED_ROLE.test(line) && !JOB_BULLET.test(line),
  );
  const focus = presentIdx >= 0 ? presentIdx : 0;
  const nearby = lines.slice(Math.max(0, focus - 4), Math.min(lines.length, focus + 3));
  const nearbyText = nearby.join("\n");

  const knownNearby = pickKnown(nearbyText);
  if (knownNearby) return knownNearby;

  if (/\bBM\b/.test(nearbyText) && /banque\s*misr/i.test(block)) return "Banque Misr";

  for (const candidate of [lines[focus - 2], lines[focus - 1], lines[focus], lines[focus + 1]]) {
    const company = fromLine(candidate);
    if (company) return company;
  }

  const loc = nearbyText.match(
    /([A-Z][A-Za-z0-9&.'() /]{2,70}?)\s*[-,|]\s*(?:New Cairo|Cairo|Giza|Alexandria|Egypt|Remote|Dubai|Riyadh|Jeddah|London)/i,
  );
  if (loc) {
    const company = fromLine(loc[1]);
    if (company) return company;
  }

  const knownBlock = pickKnown(block.slice(0, 1400));
  if (knownBlock) return knownBlock;
  return fallback?.trim() || "N/A";
}

function cleanCompany(raw: string): string {
  return raw
    .replace(/\s*[-,|]\s*(?:New Cairo|Cairo|Giza|Alexandria|Egypt|Remote|Dubai|Riyadh).*$/i, "")
    .replace(/\s+\d{4}\b.*$/, "")
    .replace(/\s+\b(?:Present|Current|now)\b.*$/i, "")
    .replace(/^\s*(?:at|with|for)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeEmployer(name: string): string {
  if (/^cib$/i.test(name)) return "Commercial International Bank (CIB)";
  if (/^nbk$/i.test(name)) return "National Bank of Kuwait (NBK)";
  if (/^adib$/i.test(name)) return "Abu Dhabi Islamic Bank (ADIB)";
  if (/^nbe$/i.test(name)) return "National Bank of Egypt";
  if (/^hsbc$/i.test(name)) return "HSBC Bank EGYPT";
  if (/^qnb$/i.test(name)) return "QNB Alahli";
  if (/^infinix$/i.test(name)) return "Infinix Smartphone Company";
  if (/bank du caire|banque du caire/i.test(name)) return "Banque du Caire";
  if (/^corplease$/i.test(name)) return "CORPLEASE";
  return name;
}

export function extractPosition(text: string, fallback?: string): string {
  const block = experienceBlock(normalizeCvText(text)) || normalizeCvText(text);
  const lines = block
    .split(/\n+/)
    .map((l) => l.replace(/^[-–—•*\s]+/, "").replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 6 && l.length < 140);

  const stripDates = (line: string) =>
    line
      .replace(/\s+(?:from|since)?\s*(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{4}).*$/i, "")
      .replace(/\s+[-–—]\s+\d{4}.*$/, "")
      .trim();

  const pickTitle = (line: string) => {
    const title = stripDates(line.replace(/^[-•\d.\s]+/, ""));
    if (title.length < 6) return "";
    const commaBits = title.split(",").map((part) => part.trim()).filter(Boolean);
    const lastBit = commaBits[commaBits.length - 1];
    if (commaBits.length > 1 && lastBit && TITLE_RE.test(lastBit) && lastBit.length < 70) {
      return lastBit.replace(/\.$/, "");
    }
    return title.replace(/\.$/, "");
  };

  const presentTitle = lines.find(
    (line) => TITLE_RE.test(line) && /\b(present|current|now)\b/i.test(line) && !JOB_BULLET.test(line) && !EXCLUDED_ROLE.test(line),
  );
  if (presentTitle) {
    const title = pickTitle(presentTitle);
    if (title) return title;
  }

  for (const line of lines.slice(0, 16)) {
    if (/^(profile|summary|education|skills|certif|project|contact|professional experience|work experience)/i.test(line)) continue;
    if (EXCLUDED_ROLE.test(line) || JOB_BULLET.test(line)) continue;
    if (/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}$/.test(line) && !TITLE_RE.test(line)) continue;
    if (TITLE_RE.test(line) && !/@/.test(line) && !LOCATION_HINT.test(line.split("-")[0] ?? line)) {
      const title = pickTitle(line);
      if (title) return title;
    }
  }
  if (fallback && !EXCLUDED_ROLE.test(fallback) && TITLE_RE.test(fallback)) {
    const title = pickTitle(normalizeCvText(fallback.trim()));
    if (title) return title;
  }
  return fallback?.trim() || "N/A";
}

export function extractSheetDepartment(text: string, position: string, fallback?: string): string {
  const pos = position.toLowerCase();
  const block = experienceBlock(normalizeCvText(text)).slice(0, 700).toLowerCase();
  const hay = `${pos} ${block}`;
  if (/business intelligence|\bbi\b|data analyst|data engineer|machine learning|software developer/.test(pos)) {
    return "Information Technology";
  }
  if (/\bsmes?\b|corporate banking|premier relationship|elite relationship/.test(pos)) return "SMEs";
  if (/branch manager|branch operations|\bteller\b|customer service representative|\bcashier\b/.test(pos)) return "Branches";
  if (/retail|bancassurance|sales representative|insurance specialist|staff sales|relationship officer/.test(pos)) return "Retail";
  if (/relationship manager/.test(pos)) return "SMEs";
  if (/operational risk|risk management|risk analyst|conduct risk/.test(pos)) return "Risk";
  if (/governance, risk, and compliance|\bgrc\b/.test(pos)) return "Risk";
  if (/credit/.test(pos)) return "Credit";
  if (/compliance|\baml\b|\bkyc\b|sanctions/.test(pos)) return "Compliance";
  if (/payroll/.test(pos)) return "Finance/HR";
  if ((/recruitment|human resources|\bhr\b/.test(pos) && /admin/.test(pos)) || /admin assistant/.test(pos)) return "HR/Admin";
  if (/recruitment|human resources|\bhr\b/.test(pos)) return "HR";
  if (/accountant|accounting|financial reporting|treasurer/.test(pos)) return "Finance/Accounting";
  if (/market research|economic research|growth research|market insights/.test(pos)) return "Research";
  if (/quality|test engineer|\bqa\b|\bqc\b|software tester/.test(pos)) return "Quality Assurance";
  if (/data engineer|developer|\bsoc\b/.test(pos)) return "Information Technology";
  if (/treasury/.test(pos)) return "Treasury";
  if (/\bsmes?\b|corporate banking/.test(hay)) return "SMEs";
  if (/branch manager|branch operations/.test(hay)) return "Branches";
  if (/business intelligence|data analyst|data engineer/.test(hay)) return "Information Technology";
  if (/retail|bancassurance/.test(hay)) return "Retail";
  if (/relationship manager/.test(hay)) return "SMEs";
  if (/operational risk|risk management/.test(hay)) return "Risk";
  if (/credit/.test(hay)) return "Credit";
  if (/compliance|\baml\b|\bkyc\b/.test(hay)) return "Compliance";
  if (/recruitment|human resources/.test(hay)) return "HR";
  if (/accountant|accounting|finance/.test(hay)) return "Finance/Accounting";
  if (fallback === "Corporate & SME Banking") return "SMEs";
  if (fallback === "Retail Banking") return "Retail";
  if (fallback === "Credit Risk") return "Credit";
  if (fallback === "Human Resources") return "HR";
  if (fallback === "Finance & Accounting") return "Finance/Accounting";
  if (fallback === "Data & Analytics") return "Research";
  if (fallback === "Compliance & AML") return "Compliance";
  return fallback || "N/A";
}

function formatTrainingItem(item: string, recentEmployer?: string): string | null {
  let cleaned = item
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/\s*[-|.]\s*$/, "")
    .replace(/^(certificates?|certifications?|training courses?|courses?\s*&\s*certificates?)\s*:?\s*/i, "")
    .trim();
  if (cleaned.length < 8 || cleaned.length > 400) return null;
  if (/^(issued date|licence no|license no|credential no|language|skills|education)$/i.test(cleaned)) return null;
  if (/^(english|arabic|french|german)\b/i.test(cleaned)) return null;
  if (/\binternship\b|intern training|summer training|\(student\)/i.test(cleaned)) return null;
  if (ACADEMIC_TRAINING.test(cleaned) && !PROFESSIONAL_CERT.test(cleaned)) return null;
  const looksLikeTool =
    /^(power bi|azure|oracle|sql server|aws|toad|ssis|ssas|python|excel)\b/i.test(cleaned) &&
    !/certified|certificate|certification|nanodegree|coursera|udemy|datacamp|associate|fundamentals|academy|\bebi\b/i.test(cleaned);
  if (looksLikeTool) return null;
  if (!PROFESSIONAL_CERT.test(cleaned)) return null;
  if (
    !/certified|certificate|certification|nanodegree|course|fundamentals|associate|diploma|licensed|licence|coursera|udemy|datacamp|academy|\bebi\b|\bcism\b|\bcisa\b|\baz-900\b|\bcfa\b|\bistqb\b|\bpmp\b|\bitil\b|\baml\b|\bifrs\b/i.test(
      cleaned,
    )
  ) {
    return null;
  }
  if (CERT_ISSUER.test(cleaned)) return cleaned;
  const year = cleaned.match(/\b(20\d{2}|19\d{2})\b/)?.[1];
  const org = EMPLOYERS.find((name) => new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(cleaned));
  if (year && org && !cleaned.includes(" - ")) {
    cleaned = `${cleaned.replace(new RegExp(`\\s*\\(?\\s*${year}\\s*\\)?`), "").trim()} (${year} - ${normalizeEmployer(org)})`;
  } else if (year && recentEmployer && /ebi|academy|internal/i.test(cleaned) && !/\(.*\d{4}/.test(cleaned)) {
    cleaned = `${cleaned} (${year} - ${recentEmployer})`;
  }
  return cleaned;
}

export function extractTraining(text: string, certifications: string[] = [], recentEmployer?: string): string {
  const normalized = normalizeCvText(text);
  const chunks: string[] = [...certifications];
  const headingRe =
    /(?:^|\n)\s*(?:certificates?|certifications?|training programs?|courses\s*&\s*certificates?|professional development|licenses? & certifications?)\b/gi;
  const matches = [...normalized.matchAll(headingRe)];
  const starts = matches.length
    ? matches.map((m) => m.index ?? 0)
    : normalized.search(/(?:^|\n)\s*(?:certificates?|certifications?)\b/i) >= 0
      ? [normalized.search(/(?:^|\n)\s*(?:certificates?|certifications?)\b/i)]
      : [];

  for (const start of starts) {
    const slice = normalized.slice(start, start + 2500);
    const end = slice.search(
      /\n(?:projects?|technical skills|experience|education|languages?|soft skills|work experience|professional experience|skills)\b/i,
    );
    const body = end > 40 ? slice.slice(0, end) : slice;
    const items = body
      .split(/\n|•||;/)
      .map((s) => s.replace(/^[-–—\s]+/, "").replace(/^[^A-Za-z]+/, "").trim())
      .filter((s) => s.length > 6);
    chunks.push(...items);
  }

  const cleaned = unique(chunks.map((item) => formatTrainingItem(item, recentEmployer)).filter((s): s is string => Boolean(s))).slice(0, 40);
  if (!cleaned.length) return "N/A";
  return cleaned.join("; ");
}

export function splitTrainingItems(training: string): string[] {
  if (!training || /^n\/a$/i.test(training.trim())) return [];
  return training
    .replace(/\.$/, "")
    .split(/\s*;\s*|\n|•|/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length > 2 && !/^n\/a$/i.test(s));
}

export function buildExtraction(input: {
  name: string;
  currentTitle?: string;
  currentEmployer?: string;
  department?: string;
  yearsExperience?: number;
  certifications?: string[];
  rawText?: string;
}): ExtractionRow {
  const text = normalizeCvText(input.rawText || `${input.name} ${input.currentTitle ?? ""} ${input.currentEmployer ?? ""}`);
  const position = extractPosition(text, input.currentTitle);
  const employer = extractEmployer(text, input.currentEmployer);
  const years = extractYearsOfExperience(text, input.yearsExperience ?? 0);
  return {
    name: cleanPersonName(input.name) || input.name,
    employer,
    department: extractSheetDepartment(text, position, input.department),
    position,
    years: formatYears(years),
    training: extractTraining(text, input.certifications, employer === "N/A" ? undefined : employer),
  };
}

export function extractionToSheetRow(row: ExtractionRow): string[] {
  return [row.name, row.employer, row.department, row.position, row.years, row.training];
}
