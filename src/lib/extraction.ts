import { cleanPersonName, isLikelyPersonName, nameFromFileName, pickBestPersonName } from "./person-name";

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
  "Mashreq Bank",
  "Emirates Islamic Bank",
  "Abu Dhabi Commercial Bank",
  "ADCB",
  "Sarai Market",
  "EG Bank",
  "EG BANK",
  "HDL Egypt",
  "Kilvvr",
  "Orascom",
  "Pioneers Securities",
  "Intesa Sanpaolo",
  "Alexbank",
  "Mashreq",
  "Allianz Egypt",
  "Commercial International Bank (CIB)",
  "Arab African International Bank",
  "AAIB",
  "Al-Araby Group",
  "Mindspace Holding",
  "Arab Urban Investment",
  "TMG Group",
  "Middle East CO",
  "EG Bank",
];

const EMPLOYER_VERB =
  /\b(maintaining|understood|assessed|ensuring|delivering|managed|handled|processed|collaborated|identified|resolved|validated|demonstrated|seeking|looking|aiming|results|driven|experienced|highly|motivated|organization|responsibilit|understood|appropriate|tailored|navigate|confident|writing|formally|express|saved|costs|increasing|profits|exceeding|open|supporting|handling|during|property|insurance|achievement|solutions|complaints|branch|targets|speed|accuracy|million|annually|leadership|collaboration|sure|there|make|manage|liaise|audits|annual|supervise|review|support|prepare|collabora)\b/i;

const EMPLOYER_JUNK =
  /\b(key skills|skills|summary|objective|organization and|personal information|military status|marital status|references|duties|responsibilities|professional summary|work history|contact information)\b/i;

const COMPANY_HINT =
  /\b(bank|group|company|corp|corporation|holding|insurance|brokerage|securities|fintech|solutions|institute|hospital|market|egypt|misr|canal|international|financial|capital|leasing|telecom|consulting|services|foundation|n\.?v\.?|s\.?a\.?e\.?|llc|ltd|egyptian|sanpaolo|mashreq|fawry|allianz|vodafone|orange|teleperformance|orascom|pioneers|fintrek|brokerage)\b/i;

const TITLE_ONLY =
  /\b(manager|officer|analyst|engineer|specialist|lead|head|director|representative|coordinator|teller|accountant|tester|developer|consultant|associate|supervisor|banker|architect|processor|leader|executive|assistant|administrator|intern|trainee|creator|designer|sales|banker|generalist|associate|processor|team head|avp|vp|senior|junior)\b/i;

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
  /bachelor|master'?s|\bmba\b|\bphd\b|b\.sc|\bbsc\b|m\.sc|\bmsc\b|faculty of|high school|thanaweya|university degree|graduation project|b\.com\b|bachelor'?s/i;

const PERSONAL_INFO =
  /\b(date of birth|d\.?o\.?b\.?|born on|birthday|birth date|place of birth|marital status|nationality|military status|religion|gender|address|phone|email|linkedin)\b/i;

const INTERNSHIP_TRAINING =
  /\b(intern(?:ship)?s?|summer intern|summer training|trainee|trained in|training period|virtual training|simulation day)\b/i;

const KNOWN_CREDENTIAL =
  /\b(icdl|cpa|cfa|frm|pmp|itil|cisa|cism|cissp|ccna|csdg|cma|acca|cia|istqb|cisi|az-900|prince2|pfad|ead|pfa|fra|ifrs|six sigma)\b/i;

const CERT_VERB =
  /certified|certificate|certification|licensed|licence|credential|nanodegree|professional diploma/i;

const PROFESSIONAL_ISSUER =
  /egyptian banking institute|\bebi\b|cisi|coursera|udemy|datacamp|udacity|\bedx\b|global knowledge|yat\b|financial regulatory|fra\b|libf|pmi\b|isaca|isc2/i;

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

function cleanCompany(raw: string): string {
  return raw
    .replace(/^\d+[-.)]\s*/, "")
    .replace(/\s*[-,|]\s*(?:New Cairo|Cairo|Giza|Alexandria|Egypt|Remote|Dubai|Riyadh|Mohandessin|Heliopolis).*$/i, "")
    .replace(/\s+\d{4}\b.*$/, "")
    .replace(/\s+\b(?:Present|Current|now)\b.*$/i, "")
    .replace(/^\s*(?:at|with|for)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyEmployer(raw: string): boolean {
  const company = cleanCompany(raw);
  if (!company || company.length < 3 || company.length > 72) return false;
  if (EMPLOYER_JUNK.test(company)) return false;
  if (EMPLOYER_VERB.test(company)) return false;
  if (JOB_BULLET.test(company)) return false;
  if (PERSONAL_INFO.test(company)) return false;
  if (/@/.test(company)) return false;
  if (/^(tools|email|phone|skills|cairo|giza|alexandria|egypt|dubai|riyadh|jeddah|london|remote)$/i.test(company)) return false;
  if (/^(manage|supervise|review|support|prepare|develop|lead|assist|conduct|perform|implement|maintain|handle|deliver|ensure|monitor|analyze|analyse)\b/i.test(company)) return false;
  if (/\b(mohandessin|helio|lotus|settlement|district|villa|street|building|address)\b/i.test(company) && !COMPANY_HINT.test(company)) {
    return false;
  }

  const words = company.split(/\s+/).filter(Boolean);
  if (words.length > 9) return false;
  if (company.endsWith(".") && words.length >= 4) return false;
  if (TITLE_ONLY.test(company) && !COMPANY_HINT.test(company)) return false;
  if (words.length >= 5 && !COMPANY_HINT.test(company) && TITLE_ONLY.test(company)) return false;
  return true;
}

function companyFromLine(raw?: string): string {
  if (!raw) return "";
  const company = cleanCompany(raw);
  if (!isLikelyEmployer(company)) return "";
  if (/^(job description|responsibilit|profile|summary|experience|education|duties|key achievements)\b/i.test(company)) {
    return "";
  }
  if (/\bsector\b/i.test(company)) return "";
  if (/^\(?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)/i.test(company)) {
    return "";
  }
  if (!COMPANY_HINT.test(company) && !pickKnownEmployer(company)) return "";
  return company;
}

function employerFromSummary(text: string): string | null {
  const summary = section(text, /professional summary|^summary\b|profile/i, /\n(?:experience|education|skills|key skills|work experience)/i);
  if (!summary) return null;
  const yearsAt = summary.match(/\b(\d+)\+?\s*years?\s+at\s+([A-Za-z][A-Za-z0-9&.'() /-]{2,48})/i);
  if (yearsAt) {
    const fragment = yearsAt[2].replace(/\s*,.*$/, "").trim();
    const known = pickKnownEmployer(fragment) ?? pickKnownEmployer(`${fragment} Bank`) ?? companyFromLine(fragment);
    if (known) return known;
  }
  return pickKnownEmployer(summary.slice(0, 900));
}

function pickKnownEmployer(hay: string, minIndex = 0): string | null {
  let best: { label: string; index: number } | null = null;
  for (const name of EMPLOYERS) {
    if (/^information technology institute$/i.test(name)) continue;
    if (/^(microsoft|amazon|dell|valeo|ibm)$/i.test(name) && /(?:office|excel|word|powerpoint|access|azure|skills|tools)\b/i.test(hay)) {
      continue;
    }
    const re = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
    let match: RegExpExecArray | null;
    while ((match = re.exec(hay)) !== null) {
      const index = match.index;
      if (index < minIndex) continue;
      if (!best || index < best.index) best = { label: normalizeEmployer(name), index };
    }
  }
  return best?.label ?? null;
}

function employerFromPresentRole(block: string): string | null {
  const presentMatches: { start: Date; index: number; endIndex: number }[] = [];
  for (const match of block.matchAll(RANGE_RE)) {
    if (!/present|current|now/i.test(match[2])) continue;
    const start = parseDateToken(match[1]);
    if (!start) continue;
    const idx = match.index ?? 0;
    const before = block.slice(Math.max(0, idx - 24), idx);
    if (/\b(is|are|was|were|make|ensure|that)\s*$/i.test(before)) continue;
    presentMatches.push({ start, index: idx, endIndex: idx + match[0].length });
  }
  presentMatches.sort((a, b) => b.start.getTime() - a.start.getTime());

  for (const hit of presentMatches) {
    const snippetStart = Math.max(0, hit.index - 350);
    const snippet = block.slice(snippetStart, Math.min(block.length, hit.endIndex + 400));
    const relativePresent = hit.index - snippetStart;
    const known = pickKnownEmployer(snippet, Math.max(0, relativePresent - 30));
    if (known) return known;

    const snippetLines = snippet
      .split(/\n+/)
      .map((line) => line.replace(/^[-–—•\s]+/, "").replace(/\s+/g, " ").trim())
      .filter(Boolean);

    for (const line of [...snippetLines].reverse()) {
      const pipeParts = line.split(/\s*[|–—]\s*/);
      if (pipeParts.length >= 2) {
        for (const part of pipeParts.slice(1)) {
          const company = companyFromLine(part);
          if (company) return company;
        }
        for (const part of pipeParts) {
          const company = companyFromLine(part);
          if (company) return company;
        }
      }

      const atMatch = line.match(/\b(?:at|@)\s+(.+)$/i);
      if (atMatch) {
        const company = companyFromLine(atMatch[1]);
        if (company) return company;
      }

      const commaParts = line.split(",").map((p) => p.trim());
      if (commaParts.length >= 2) {
        for (const part of commaParts.slice(1)) {
          if (/^(cairo|giza|alexandria|egypt|remote)$/i.test(part)) continue;
          const company = companyFromLine(part);
          if (company) return company;
        }
      }

      const company = companyFromLine(line);
      if (company) return company;
    }

    const forward = block.slice(hit.endIndex, Math.min(block.length, hit.endIndex + 500));
    const forwardKnown = pickKnownEmployer(forward);
    if (forwardKnown) return forwardKnown;
  }
  return null;
}

export function extractEmployer(text: string, fallback?: string): string {
  const normalized = normalizeCvText(text);
  const block = experienceBlock(normalized) || normalized;
  const lines = block
    .split(/\n+/)
    .map((line) => line.replace(/^[-–—•\s]+/, "").replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 1 && !/^(professional experience|work experience|employment history|experience):?$/i.test(line));

  const fromPresent = employerFromPresentRole(block);
  if (fromPresent) return fromPresent;

  const fromSummary = employerFromSummary(normalized);
  if (fromSummary) return fromSummary;

  const presentIdx = lines.findIndex(
    (line) => /\b(present|current|now)\b/i.test(line) && !EXCLUDED_ROLE.test(line) && !JOB_BULLET.test(line),
  );
  const focus = presentIdx >= 0 ? presentIdx : 0;
  const nearby = lines.slice(Math.max(0, focus - 5), Math.min(lines.length, focus + 4));
  const nearbyText = nearby.join("\n");

  const knownNearby = pickKnownEmployer(nearbyText);
  if (knownNearby) return knownNearby;

  if (/\bBM\b/.test(nearbyText) && /banque\s*misr/i.test(block)) return "Banque Misr";

  for (const candidate of nearby) {
    const pipeParts = candidate.split(/\s*[|–—]\s*/);
    if (pipeParts.length >= 2) {
      for (const part of pipeParts.slice(1)) {
        const company = companyFromLine(part);
        if (company) return company;
      }
    }
    const company = companyFromLine(candidate);
    if (company && (COMPANY_HINT.test(company) || !TITLE_ONLY.test(company))) return company;
  }

  const loc = nearbyText.match(
    /([A-Z][A-Za-z0-9&.'() /]{2,70}?)\s*[-,|]\s*(?:New Cairo|Cairo|Giza|Alexandria|Egypt|Remote|Dubai|Riyadh|Jeddah|London)/i,
  );
  if (loc) {
    const company = companyFromLine(loc[1]);
    if (company) return company;
  }

  const knownBlock = pickKnownEmployer(block.slice(0, 2200));
  if (knownBlock) return knownBlock;

  const fb = fallback?.trim();
  if (fb && isLikelyEmployer(fb)) return cleanCompany(fb);
  return "N/A";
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
  if (/^alexbank$/i.test(name)) return "Alex Bank";
  if (/^adcb$/i.test(name)) return "Abu Dhabi Commercial Bank (ADCB)";
  if (/^mashreq$/i.test(name)) return "Mashreq Bank";
  if (/^aaib$/i.test(name)) return "Arab African International Bank";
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

function looksLikeJobLine(line: string): boolean {
  if (JOB_BULLET.test(line)) return true;
  if (TITLE_RE.test(line) && LOCATION_HINT.test(line)) return true;
  if (TITLE_RE.test(line) && /\b(present|current|\d{4})\b/i.test(line) && line.length > 40) return true;
  if (
    TITLE_RE.test(line) &&
    line.length < 85 &&
    !/course|certif|training|workshop|diploma|program|seminar/i.test(line)
  ) {
    return true;
  }
  return false;
}

function isJunkTrainingLine(cleaned: string): boolean {
  if (PERSONAL_INFO.test(cleaned)) return true;
  if (/^(?:&|and)\s*(?:courses?|training|certificates?|certifications?)\b/i.test(cleaned)) return true;
  if (/^(?:certificates?|certifications?|courses?|trainings?)\s*:?\s*(?:&|and)?\s*(?:courses?|training|certificates?)?\s*:?\s*$/i.test(cleaned)) {
    return true;
  }
  if (/^(languages?|skills|key skills|technical skills|core competencies|soft skills|education|summary of qualification|other qualification|personal information|extracurricular)\s*:?\s*$/i.test(cleaned)) {
    return true;
  }
  if (/^(cairo|giza|alexandria|new cairo),?\s*(egypt)?$/i.test(cleaned)) return true;
  if (/^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{4}$/i.test(cleaned)) {
    return true;
  }
  if (/^[A-Za-z]{3,9}\s+\d{4}\s*-\s*[A-Za-z]{3,9}\s+\d{4}/.test(cleaned)) return true;
  if (/^organization:\s*/i.test(cleaned) && cleaned.length < 50) return true;
  if (/^(by|at)\s*:/i.test(cleaned) && cleaned.length < 60) return true;
  if (/\b(student activity|extracurricular|committee member|participant at model)\b/i.test(cleaned)) return true;
  if (/^(problem solver|self-?\s*motivated|capable of working|good communication|presentation skills|sales skills|negotiator|professional)\b/i.test(cleaned)) {
    return true;
  }
  return false;
}

function isProfessionalCertItem(cleaned: string, fromSection = false): boolean {
  if (INTERNSHIP_TRAINING.test(cleaned)) return false;
  if (/payment certificate|interim payment|completion certificate|experience certificate/i.test(cleaned)) return false;
  if (/\bmba\b/i.test(cleaned) && !/\b(certified|certificate|certification)\b/i.test(cleaned)) return false;
  if (ACADEMIC_TRAINING.test(cleaned) && !CERT_VERB.test(cleaned) && !KNOWN_CREDENTIAL.test(cleaned) && !/\b(completed|advanced|professional)\b/i.test(cleaned)) {
    return false;
  }
  if (/\b(university|faculty)\b/i.test(cleaned) && /diploma/i.test(cleaned) && !CERT_VERB.test(cleaned) && !KNOWN_CREDENTIAL.test(cleaned)) {
    return false;
  }
  if (/\b(english|arabic|french|german|ielts|toefl)\b/i.test(cleaned) && !CERT_VERB.test(cleaned) && !KNOWN_CREDENTIAL.test(cleaned) && !/\b(course|training|certificate)\b/i.test(cleaned)) {
    return false;
  }
  if (KNOWN_CREDENTIAL.test(cleaned)) return true;
  if (CERT_VERB.test(cleaned)) return true;
  if (/\b(training course|professional training|customer service training|in-house course|in house course|workshop|seminar|training program)\b/i.test(cleaned)) {
    return true;
  }
  if (fromSection && /\b(course|training|workshop|seminar|certification program|diploma)\b/i.test(cleaned) && !INTERNSHIP_TRAINING.test(cleaned)) {
    if (ACADEMIC_TRAINING.test(cleaned) && !/\b(advanced|professional|completed|executive)\b/i.test(cleaned)) return false;
  if (/^(effective|handling|maintaining|emphasis|problem solving|communication skills|soft skills|completed a comprehensive)\b/i.test(cleaned)) return false;
  if (/focusing on:?$/i.test(cleaned)) return false;
    return cleaned.length >= 8 && cleaned.length <= 160;
  }
  if (/\b(anti-?money laundering|\baml\b).{0,40}(certificate|certification|course)\b/i.test(cleaned)) return true;
  if (/\begyptian banking institute|\bebi\b/i.test(cleaned) && !INTERNSHIP_TRAINING.test(cleaned)) return true;
  if (PROFESSIONAL_ISSUER.test(cleaned) && (CERT_VERB.test(cleaned) || /\b(course|workshop|diploma)\b/i.test(cleaned) || KNOWN_CREDENTIAL.test(cleaned))) {
    return true;
  }
  if (/\bin house course\b/i.test(cleaned) && /\b(enbd|adib|cib|nbe|hsbc|qnb|emirates|scb|suez)\b/i.test(cleaned)) return true;
  if (/\bdiploma\b/i.test(cleaned) && /\b(google|yat|professional financial|electronic accounting|digital marketing)\b/i.test(cleaned)) {
    return true;
  }
  if (/\b(completed|awarded|recognized)\b/i.test(cleaned) && /\b(course|training|analysis|taxation|carnegie|berlitz|institute)\b/i.test(cleaned)) {
    return true;
  }
  return false;
}

function formatTrainingItem(item: string, recentEmployer?: string, fromSection = false): string | null {
  let cleaned = item
    .replace(/[–—]/g, "-")
    .replace(/[\uF020]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*[-|.]\s*$/, "")
    .replace(
      /^(certificates?|certifications?|training courses?|courses?(?:\s*(?:&|and)\s*(?:training|certificates?|certifications?))?|courses?\s*&\s*certifications?)\s*:?\s*/i,
      "",
    )
    .trim();
  if (!cleaned) return null;
  if (cleaned.length > 180) return null;
  if (cleaned.length < 4) return null;
  if (cleaned.length < 8 && !KNOWN_CREDENTIAL.test(cleaned)) return null;
  if (/^(issued date|licence no|license no|credential no|language|skills|education|courses?|certifications?)$/i.test(cleaned)) {
    return null;
  }
  if (isJunkTrainingLine(cleaned)) return null;
  if (looksLikeJobLine(cleaned)) return null;
  if (
    /^microsoft (powerpoint|excel|word|access|office|ms office)\b/i.test(cleaned) &&
    !CERT_VERB.test(cleaned) &&
    !PROFESSIONAL_ISSUER.test(cleaned)
  ) {
    return null;
  }
  if (!isProfessionalCertItem(cleaned, fromSection)) return null;

  const year = cleaned.match(/\b(20\d{2}|19\d{2})\b/)?.[1];
  const org = EMPLOYERS.find((name) => new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(cleaned));
  if (year && org && !cleaned.includes(" - ") && PROFESSIONAL_ISSUER.test(cleaned)) {
    cleaned = `${cleaned.replace(new RegExp(`\\s*\\(?\\s*${year}\\s*\\)?`), "").trim()} (${year} - ${normalizeEmployer(org)})`;
  } else if (year && recentEmployer && PROFESSIONAL_ISSUER.test(cleaned) && !/\(.*\d{4}/.test(cleaned)) {
    cleaned = `${cleaned} (${year} - ${recentEmployer})`;
  }
  return cleaned;
}

const TRAINING_HEADING_RE =
  /(?:^|\n)[\s•\-–—*]*((?:certificates?|certifications?|courses?(?:\s*(?:&|and)\s*(?:training|certificates?|certifications?))?|certifications?\s*(?:&|and)\s*courses?|training(?:\s+programs?|\s+courses?)|professional development|licenses?(?:\s*&\s*certifications?))\s*:?)\s*(?=\n|$)/gi;

const TRAINING_STOP_RE =
  /\n[\s•\-–—*]*((?:projects?|technical skills|key skills|computer skills|personal skills|core competencies|experience|education|languages?|soft skills|work experience|professional experience|extracurricular|personal information|summary of qualification|other qualification|skills))\b/i;

function standaloneCredentials(text: string): string[] {
  const found: string[] = [];
  const patterns = [
    /\b((?:ICDL|CPA|CFA|FRM|PMP|CISM|CISA|CCNA|CSDG|CMA|ACCA|CIA|ISTQB|CISI|ISO\s*27001|GRCP|GRCA|CC)(?:\s*(?:certified|certificate|certification|lead implementer))?)\b/gi,
    /\b(Certified (?:Public Accountant|Information Security Manager|Ethical Hacker|Scrum Master|Data Scientist)(?:\s*\([^)]+\))?)/gi,
    /\b((?:Anti-?Money Laundering|AML)\s+(?:Certificate|Certification|Course)(?:\s*[-–]\s*[^.\n]{6,60})?)/gi,
    /\b(IFRS(?:\s+(?:Certificate|Certification|Diploma))?)\b/gi,
    /\b(Six Sigma(?:\s+Yellow|\s+Green|\s+Black)?\s+Belt)\b/gi,
    /\b((?:Customer Service|Credit|AML|KYC|Trade Finance|Treasury|Risk|Compliance)\s+(?:Training\s+)?Course)\b/gi,
    /\b(CSDG(?:\s+certified)?)\b/gi,
  ];
  for (const re of patterns) {
    for (const match of text.matchAll(re)) {
      if (match[1]) found.push(match[1].replace(/\s+/g, " ").trim());
    }
  }
  return found;
}

export function extractTraining(text: string, certifications: string[] = [], recentEmployer?: string): string {
  const normalized = normalizeCvText(text);
  const chunks: { item: string; fromSection: boolean }[] = certifications.map((item) => ({ item, fromSection: true }));
  const matches = [...normalized.matchAll(TRAINING_HEADING_RE)];
  const starts = matches.map((m) => m.index ?? 0);

  for (const start of starts) {
    const slice = normalized.slice(start, start + 2800);
    const end = slice.search(TRAINING_STOP_RE);
    const body = end > 24 ? slice.slice(0, end) : slice;
    const items = body
      .split(/\n|•||;/)
      .map((s) => s.replace(/^[-–—\s]+/, "").replace(/^[^A-Za-z]+/, "").trim())
      .filter((s) => s.length > 3);
    for (const item of items) {
      const normalizedItem = item.replace(/\s+/g, " ").trim();
      if (isJunkTrainingLine(normalizedItem)) continue;
      if (looksLikeJobLine(normalizedItem)) continue;
      chunks.push({ item: normalizedItem, fromSection: true });
    }
  }

  for (const item of standaloneCredentials(normalized)) {
    chunks.push({ item, fromSection: false });
  }

  const cleaned = unique(
    chunks
      .map(({ item, fromSection }) => formatTrainingItem(item, recentEmployer, fromSection))
      .filter((s): s is string => Boolean(s)),
  ).slice(0, 40);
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
  fileName?: string;
}): ExtractionRow {
  const text = normalizeCvText(input.rawText || `${input.name} ${input.currentTitle ?? ""} ${input.currentEmployer ?? ""}`);
  const position = extractPosition(text, input.currentTitle);
  const employer = extractEmployer(text, input.currentEmployer);
  const years = extractYearsOfExperience(text, input.yearsExperience ?? 0);
  const name = pickBestPersonName(
    [cleanPersonName(input.name), nameFromFileName(input.fileName), input.name],
    ["stored", "filename", "fallback"],
  );
  return {
    name,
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
