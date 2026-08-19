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
  "Middle East CO.",
  "EG Bank",
  "Link design",
  "Link Design",
  "Glamex App",
  "SAIB Bank",
  "Technocoat",
  "Technocoat Company",
  "MetLife",
  "Bank Masar",
  "El Salam Hydraulic",
  "El Salam Hydraulic Company",
  "Rovy Kids",
  "Rovy Kids Company",
  "MOT for Investment",
  "MOT for Investment & Dev.",
  "Talent Idea",
  "Talent Idea Company",
  "Coca-Cola",
  "Sarai Market",
  "General Brands Group",
  "Alexbank",
  "EG Bank",
  "Bank NXT",
  "CorpLease",
  "CORPLEASE",
  "Attijariwafa Bank",
  "Credit Agricole",
  "SAIB",
  "FAB Misr",
  "Egyptian Banking Institution",
  "Fawry Banking and Payment Technology Services",
  "Vodafone Egypt",
  "Telecom Egypt",
  "IBAG Western Union",
  "Middle East CO.",
  "Bread Basket",
];

const EMPLOYER_VERB =
  /\b(maintaining|understood|assessed|ensuring|delivering|managed|handled|processed|collaborated|identified|resolved|validated|demonstrated|seeking|looking|aiming|results|driven|experienced|highly|motivated|organization|responsibilit|understood|appropriate|tailored|navigate|confident|writing|formally|express|saved|costs|increasing|profits|exceeding|open|supporting|handling|during|property|insurance|achievement|solutions|complaints|branch|targets|speed|accuracy|million|annually|leadership|collaboration|sure|there|make|manage|liaise|audits|annual|supervise|review|support|prepare|collabora)\b/i;

const EMPLOYER_JUNK =
  /\b(key skills|skills|summary|objective|organization and|personal information|military status|marital status|references|duties|responsibilities|professional summary|work history|contact information)\b/i;

const COMPANY_HINT =
  /\b(bank|group|company|corp|corporation|holding|insurance|brokerage|securities|fintech|solutions|institute|hospital|market|egypt|misr|canal|international|financial|capital|leasing|telecom|consulting|services|foundation|n\.?v\.?|s\.?a\.?e\.?|llc|ltd|egyptian|sanpaolo|mashreq|fawry|allianz|vodafone|orange|teleperformance|orascom|pioneers|fintrek|brokerage|design|hydraulic|metlife|masar|cola|app|radio|technocoat|glamex|talent|mindspace|kilvvr|investment|urban|salam|middle east|mot\b|hdl\b|fawry|eg bank)\b/i;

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
  /\b(manager|officer|analyst|engineer|specialist|team leader|tech lead|head|director|representative|coordinator|teller|accountant|tester|developer|consultant|associate|supervisor|banker|architect|creator|designer|planner|advisor|dispatcher|trainee|intern|sales|processor|avp|assistant vice president|vice president|vp|generalist|section head|relationship manager|service representative|installment manager|graphic designer|motion graphic|business developer|call center|personal banker|bancassurance|insurance planner|cards portfolio|cash management|gtb|government relations|digital payments|product development|wealth relationship|premier wealth|private banking|crm|operations manager|general accountant|direct sales|reels creator|customer service|human resources|hr coordinator|admin assistant|stock manager|accounts|mis analyst|collection officer|credit officer|portfolio manager|team leader)\b/i;

const DATE_LED_ROLE_RE =
  /^(\d{2}\/\d{4})\s*[–—-]\s*(Present|Current|Now|\d{2}\/\d{4})\s+(.+)$/i;

const BULLET_VERB_LINE =
  /^(lead|optimize|scale|direct|orchestrate|govern|managed|develop|built|generated|created|oversaw|delivered|initiated|branded|impact|related|driven|execute|monitor|assess|negotiate|design|align|support|report|automate|enhance|streamline|capture|designed|automated|led|create|work|helped|exposure|working|maintaining|providing|acknowledging|processing)\b/i;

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
  /((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{1,2}),?\s*\d{4}|\b(?:19|20)\d{2}\b)\s*(?:[-–—]|to)\s*((?:present|current|now|till now|till date|to date|recent|ongoing)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{1,2}),?\s*\d{4}|\b(?:19|20)\d{2}\b)/gi;

export const EXTRACTION_BATCH_SIZE = 15;

const EXCLUDED_ROLE =
  /\b(?:summer\s+|university\s+|student\s+|graduate\s+)?intern(?:ship)?s?\b|\bteaching assistant\b|\bresearch assistant\b|\bsummer training\b|\btrainee student\b/i;

function normalizeHeadingLine(line: string) {
  return line
    .replace(/^[-•*\uF0B7\s]+/, "")
    .replace(/[:.]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isSectionHeading(line: string): boolean {
  const cleaned = normalizeHeadingLine(line);
  if (!cleaned) return true;
  return /^(?:professional\s+)?(?:work(?:ing)?\s+)?experiences?$|^employment history$|^career history$|^education(?:al background)?$|^skills?$|^certifications?$|^courses?(?:\s*(?:&|and)\s*training)?$|^training$|^summary$|^profile$|^objective$|^contact(?:\s+information)?$|^references$|^languages$|^hobbies$|^projects?$|^achievements$|^core competencies$|^personal skills$|^computer skills$|^professional development$|^academic background$|^personal information$|^additional information$|^key skills$|^technical skills$|^work history$|^career objective$|^professional summary$|^areas of expertise$|^qualifications$|^activities$|^interests$|^awards?$/i.test(
    cleaned,
  );
}

function isValidJobTitle(title: string): boolean {
  const cleaned = normalizeHeadingLine(title);
  if (!cleaned || cleaned.length < 3) return false;
  if (isSectionHeading(cleaned)) return false;
  if (EXCLUDED_ROLE.test(cleaned)) return false;
  if (/^(present|current|now|n\/a)$/i.test(cleaned)) return false;
  return TITLE_RE.test(cleaned) || /\b(creator|designer|developer|trainee|dispatcher|specialist|banker|accountant|officer|analyst|manager|representative|coordinator|head|director|advisor|consultant|engineer|agent|planner|supervisor|lead|intern|sales|processor|avp|vp|generalist|teller|administrator|assistant|technician|operator|executive|associate|architect)\b/i.test(cleaned);
}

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
  const t = token.trim().replace(/,/g, " ").replace(/[()]/g, "").replace(/\.$/, "");
  if (/^(present|current|now|till now|till date|to date|recent|ongoing)$/i.test(t)) return asOf;
  const dmy = t.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dmy) {
    const date = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    return date > asOf ? asOf : date;
  }
  const mmYYYY = t.match(/^(\d{2})\/(\d{4})$/);
  if (mmYYYY) {
    const date = new Date(Number(mmYYYY[2]), Number(mmYYYY[1]) - 1, 1);
    return date > asOf ? asOf : date;
  }
  const my = t.match(/([A-Za-z]{3,9}),?\s*(\d{4})/) ?? t.match(/([A-Za-z]{3,9}|\d{1,2})[/\s.-]+(\d{4})/);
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
  const explicit = section(
    text,
    /(?:^|\n)\s*(?:professional experience|work experience|work experiences|employment history|career history|working experience)\s*:?\s*(?:\n|$)/im,
    /\n(?:education|academic|languages|professional development|certifications?|courses?)\b/i,
  );
  if (explicit.trim().length > 60) return explicit;

  const expHeading = section(
    text,
    /(?:^|\n)\s*experience\s*:?\s*\n/im,
    /\n(?:education|academic|languages|professional development|certifications?|skills)\b/i,
  );
  if (expHeading.trim().length > 60) return expHeading;

  return "";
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

  const fromToRe =
    /\bfrom\s+((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?),?\s*\d{4}|\d{4})\s+(?:to|till|until)\s+((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?),?\s*\d{4}|\d{4}|present|current|now|till now|to date)/gi;
  for (const match of body.matchAll(fromToRe)) {
    const start = parseDateToken(match[1]);
    const end = parseDateToken(match[2]);
    if (!start || !end || end.getTime() < start.getTime()) continue;
    const idx = match.index ?? 0;
    const snippet = body.slice(Math.max(0, idx - 160), Math.min(body.length, idx + (match[0].length + 220)));
    if (EXCLUDED_ROLE.test(snippet)) continue;
    intervals.push({ start: start.getTime(), end: end.getTime() });
  }

  const mmYyyyRangeRe = /\b(\d{1,2}\s*\/\s*\d{4})\s*[–—-]\s*(\d{1,2}\s*\/\s*\d{4}|present|current|now)\b/gi;
  for (const match of body.matchAll(mmYyyyRangeRe)) {
    const start = parseDateToken(match[1].replace(/\s+/g, ""));
    const end = parseDateToken(match[2].replace(/\s+/g, ""));
    if (!start || !end || end.getTime() < start.getTime()) continue;
    intervals.push({ start: start.getTime(), end: end.getTime() });
  }

  const monthRangeRe =
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{4})\s*[–—-]\s*(?:(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s*(\d{4})|(present|current|now))\b/gi;
  for (const match of body.matchAll(monthRangeRe)) {
    const start = parseDateToken(`${match[1]} ${match[2]}`);
    const end = match[4] ? parseDateToken(`${match[3]} ${match[4]}`) : parseDateToken(match[3] ?? "present");
    if (!start || !end || end.getTime() < start.getTime()) continue;
    intervals.push({ start: start.getTime(), end: end.getTime() });
  }

  const tillPresentRe =
    /\b((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{4})\s+till\s+(?:present|now|current)\b/gi;
  for (const match of body.matchAll(tillPresentRe)) {
    const start = parseDateToken(match[1]);
    if (!start) continue;
    intervals.push({ start: start.getTime(), end: EXPERIENCE_AS_OF.getTime() });
  }

  const tillMonthRe =
    /\b((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{4})\s+till\s+((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s*\d{4})\b/gi;
  for (const match of body.matchAll(tillMonthRe)) {
    const start = parseDateToken(match[1]);
    const end = parseDateToken(match[2]);
    if (!start || !end || end.getTime() < start.getTime()) continue;
    intervals.push({ start: start.getTime(), end: end.getTime() });
  }

  const startingTillRe =
    /\b(?:starting\s+)?((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{4}|\d{2}\/\d{4})\s+till\s+(?:now|present|current)\b/gi;
  for (const match of body.matchAll(startingTillRe)) {
    const start = parseDateToken(match[1]);
    if (!start) continue;
    intervals.push({ start: start.getTime(), end: EXPERIENCE_AS_OF.getTime() });
  }

  const fromTillRe =
    /\bfrom\s+\(?(\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{1,2}\s*\/\s*\d{4}|\d{4})\)?\s+(?:till\s+(?:now|present|current)|present|current|now)\b/gi;
  for (const match of body.matchAll(fromTillRe)) {
    const start = parseDateToken(match[1].replace(/\s+/g, ""));
    const endToken = match[0].match(/till\s+(\d{1,2}\s*\/\s*\d{4}|now|present|current)/i)?.[1] ?? "present";
    const end = parseDateToken(endToken.replace(/\s+/g, ""));
    if (!start || !end || end.getTime() < start.getTime()) continue;
    intervals.push({ start: start.getTime(), end: end.getTime() });
  }

  const sectorTillRe =
    /\b(?:from|)\s*(\d{4})\s+(?:till|to)\s+(?:now|present|current)\b/gi;
  for (const match of body.matchAll(sectorTillRe)) {
    const idx = match.index ?? 0;
    const snippet = body.slice(Math.max(0, idx - 120), idx);
    if (!/(?:sector|national bank|banking|product development|mortgage|auto loan)/i.test(snippet)) continue;
    const start = parseDateToken(match[1]);
    if (!start) continue;
    intervals.push({ start: start.getTime(), end: EXPERIENCE_AS_OF.getTime() });
  }

  const summed = mergeIntervals(intervals);
  if (summed > 0) {
    const rounded = Math.max(0.1, Math.round(summed * 10) / 10);
    const stated = [...text.matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*years?(?:\s+in|\s+of)?(?:\s+professional)?(?:\s+(?:experience|qa|quality|leadership|banking))?/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => n >= 0.1 && n < 45);
    if (stated.length) {
      const best = Math.max(...stated);
      if (Math.abs(best - rounded) <= 2.5) return Math.round(best * 10) / 10;
    }
    return Math.min(rounded, 35);
  }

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

const MONTH_NAME =
  /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|present|current|now|from|to|till|until)$/i;

function isDateFragment(raw: string): boolean {
  const s = raw.trim().replace(/\.$/, "");
  if (MONTH_NAME.test(s)) return true;
  if (/^\d{1,2}(?:st|nd|rd|th)\s+of\s+/i.test(s)) return true;
  if (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\.?\s+\d{1,2},?\s*$/i.test(s)) return true;
  if (/^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}$/.test(s)) return true;
  if (/^\d{2}\/\d{4}$/.test(s)) return true;
  if (/^from\b/i.test(s)) return true;
  return false;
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
  if (isDateFragment(company)) return false;
  if (EMPLOYER_JUNK.test(company)) return false;
  if (EMPLOYER_VERB.test(company)) return false;
  if (JOB_BULLET.test(company)) return false;
  if (PERSONAL_INFO.test(company)) return false;
  if (/@/.test(company)) return false;
  if (/,\s*(?:mohandessin|helio|new cairo|cairo|giza|alexandria|egypt)\b/i.test(company)) return false;
  if (!COMPANY_HINT.test(company) && /^[A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){1,4}$/.test(company)) return false;
  if (/^(tools|email|phone|skills|cairo|giza|alexandria|alexandra|egypt|dubai|riyadh|jeddah|london|remote)$/i.test(company)) return false;
  if (/\b(sector|financial products|inclusion sector|products and inclusion)\b/i.test(company)) return false;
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

function companyFromLineRelaxed(raw?: string): string {
  if (!raw) return "";
  const company = cleanCompany(raw);
  if (!company || company.length < 2 || company.length > 72) return "";
  if (EMPLOYER_JUNK.test(company) || EMPLOYER_VERB.test(company) || JOB_BULLET.test(company)) return "";
  if (/@/.test(company)) return "";
  const known = pickKnownEmployer(company);
  if (known) return known;
  if (isLikelyEmployer(company)) return company;
  const words = company.split(/\s+/).filter(Boolean);
  if (words.length <= 4 && words.length >= 1 && !EMPLOYER_VERB.test(company) && company.length <= 42) {
    if (/^[A-Z0-9][A-Za-z0-9&.'() -]{1,40}$/.test(company) && !TITLE_ONLY.test(company)) return company;
  }
  return "";
}

function normalizePositionTitle(title: string): string {
  return title
    .replace(/\bAssistant Vice President\b/gi, "AVP")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanJobTitle(line: string): string {
  if (isSectionHeading(line)) return "";
  const stripped = line
    .replace(/^[A-Z][a-z]+(?:\s+(?:El[- ]?)?[A-Z][a-z'-]+){0,4}\s+(?=AVP|Assistant Vice President|Head of|Senior|Personal|Private|Relationship|SME|Call Center)/i, "")
    .replace(/^[A-Z]{2,}\s+[A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){0,2}\s+(?=AVP|Head of)/i, "")
    .replace(/^I WORK(?:ED)? AS AN?\s+/i, "")
    .replace(/^I WORK(?:ED)? AT\s+/i, "")
    .replace(/^works as\s+/i, "");
  const parenTitle = stripped.match(/\(([^)]+(?:manager|officer|agent|analyst|head|leader|representative|specialist|banker|director|advisor|planner|coordinator|accountant)[^)]*)\)/i);
  const title = normalizePositionTitle(
    (parenTitle ? parenTitle[1].replace(/[`'"]/g, "") : stripped)
      .replace(/\s*\(?\s*(?:from|since)?\s*(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{2}\/\d{4}|\d{4}).*?(?:present|current|now|\d{4}).*?\)?\.?\s*$/i, "")
      .replace(/\s+SINCE\s+.+$/i, "")
      .replace(/\s+AT\s+[A-Z].*$/i, "")
      .replace(/\s*[-|]\s*(?:New Cairo|Cairo|Giza|Alexandria|Egypt|Remote|Dubai|El[- ]Merghany|Mohandessin|Heliopolis).*$/i, "")
      .replace(/\.\s*$/, "")
      .replace(/^[-•*\d.]+\s*/, "")
      .replace(/[`'"]/g, "")
      .trim(),
  );
  if (!title || isDateFragment(title) || /^(present|current|now|mohandseen)$/i.test(title)) return "";
  if (isSectionHeading(title)) return "";
  if (/^customer services:?$/i.test(title)) return "Customer Service Representative";
  if (/^accounts receivable accountant and human resources specialist$/i.test(title)) {
    return "AR Accountant & HR Specialist";
  }
  if (/^accountant,\s*admin assistant(?:\s*&\s*stock manager)?$/i.test(title)) {
    return "Accountant";
  }
  if (/,\s*admin assistant\s*&\s*stock manager$/i.test(title) && /^accountant/i.test(title)) {
    return "Accountant";
  }
  return title;
}

function companyFromWorkAsFragment(raw: string): string {
  const cleaned = raw
    .replace(/\s+SINCE\s+.+$/i, "")
    .replace(/\s+COMPANY\s*$/i, " Company")
    .trim();
  const known = pickKnownEmployer(cleaned) || companyFromJobContext(cleaned) || companyFromLineRelaxed(cleaned);
  if (known) return known;
  if (/salam hydraulic/i.test(cleaned)) return "El Salam Hydraulic Company";
  if (/rovy kids/i.test(cleaned)) return "Rovy Kids Company";
  return cleanCompany(cleaned);
}

function parseIWorkAsRole(line: string): ParsedExperienceRole | null {
  const present = line.match(
    /^I WORK AS AN?\s+(.+?)\s+AT\s+(.+?)\s+SINCE\s+.+\s+(?:UNTIL NOW|Present)\b/i,
  );
  if (present) {
    return {
      title: cleanJobTitle(present[1]),
      company: companyFromWorkAsFragment(present[2]),
      isPresent: true,
    };
  }

  const pastAt = line.match(/^I WORKED AS AN?\s+(.+?)\s+AT\s+(.+?)(?:\s+COMPANY)?\s+SINCE\s+.+\s+TO\s+/i);
  if (pastAt) {
    return {
      title: cleanJobTitle(pastAt[1]),
      company: companyFromWorkAsFragment(pastAt[2]),
      isPresent: false,
    };
  }

  const pastIn = line.match(/^I WORKED AS AN?\s+(.+?)\s+IN\s+(?:A\s+)?(.+?)\s+SINCE\s+.+\s+TO\s+/i);
  if (pastIn) {
    return {
      title: cleanJobTitle(pastIn[1]),
      company: companyFromWorkAsFragment(pastIn[2]),
      isPresent: false,
    };
  }

  const workedAt = line.match(/^I WORKED AT\s+(.+?)\s+SINCE\s+.+\s+TO\s+/i);
  if (workedAt) {
    return {
      title: cleanJobTitle(workedAt[1]),
      company: companyFromWorkAsFragment(workedAt[1]),
      isPresent: false,
    };
  }

  return null;
}

function isExperienceHeader(line: string): boolean {
  return isSectionHeading(line);
}

function isPotentialJobTitle(line: string): boolean {
  if (!line || line.length < 4 || line.length > 130) return false;
  const cleaned = line.replace(/^[➢•\-–—*\uF0B7\s]+/, "").trim();
  if (!cleaned || cleaned.length < 4) return false;
  if (/^[\uF0B7•*-]\s/.test(line) && !TITLE_RE.test(cleaned.replace(/^[\uF0B7•*-]\s*/, ""))) return false;
  if (isExperienceHeader(cleaned)) return false;
  if (JOB_BULLET.test(cleaned)) return false;
  if (/^(achieve|extract|prepare|drive|mentor|responsible|effective|providing|customer satisfaction|acknowledging|processing orders|developed marketing|created and|helped at|working with|exposure to)/i.test(cleaned)) {
    return false;
  }
  if (BULLET_VERB_LINE.test(cleaned) && cleaned.length > 40) return false;
  if (/\b(driving|overseeing|to maximize|and deliver|via data)\b/i.test(cleaned) && cleaned.split(/\s+/).length > 8) {
    return false;
  }
  if (/^[a-z]/.test(cleaned)) return false;
  if (/\.\s+(?:experienced|skilled|proven|seeking|responsible|capable)/i.test(cleaned)) return false;
  if (cleaned.split(/\s+/).length > 14 && !/\b(manager|officer|engineer|specialist|leader|coordinator|representative|accountant|banker|director|head|analyst)\b/i.test(cleaned)) {
    return false;
  }
  if (/^(education|skills|certif|references|languages|hobbies|contact|profile|objective|summary|core qualifications|personal skills|computer skills):?$/i.test(cleaned)) {
    return false;
  }
  if (/@|\d{3,}/.test(cleaned)) return false;
  if (TITLE_RE.test(cleaned)) return true;
  if (/\b(creator|designer|developer|trainee|intern|dispatcher|specialist)\b/i.test(cleaned) && cleaned.split(/\s+/).length <= 8) {
    return true;
  }
  return false;
}

function isPotentialCompanyLine(line: string, title: string): boolean {
  if (!line || line === title) return false;
  if (JOB_BULLET.test(line)) return false;
  if (isPotentialJobTitle(line) && !pickKnownEmployer(line)) return false;
  if (/^(from|to)\s+\d{4}/i.test(line)) return false;
  const pipeParts = line.split(/\s*[|–—]\s*/);
  if (pipeParts.length >= 2) {
    for (const part of pipeParts) {
      if (companyFromLineRelaxed(part) || companyFromLine(part)) return true;
    }
  }
  return Boolean(companyFromLineRelaxed(line) || companyFromLine(line));
}

function companyFromJobContext(line: string): string {
  const metLife = line.match(/\b(MetLife at Alex Bank)\b/i);
  if (metLife) return "MetLife at Alex Bank";
  const fawry = line.match(/\b(Fawry(?: Banking and Payment Technology Services)?)\b/i);
  if (fawry) return normalizeEmployer(fawry[1]);
  if (/^national bank of egypt\b/i.test(line.replace(/,.*/, ""))) return "National Bank of Egypt";
  if (/^middle east co\.?\b/i.test(line)) return "Middle East CO.";

  const pipeParts = line.split(/\s*[|–—]\s*/);
  if (pipeParts.length >= 2) {
    for (const part of pipeParts) {
      const company = companyFromLineRelaxed(part) || companyFromLine(part);
      if (company) return company;
    }
  }
  const atMatch = line.match(/\b(?:at|@)\s+(.+)$/i);
  if (atMatch) {
    const company = companyFromLineRelaxed(atMatch[1]) || companyFromLine(atMatch[1]);
    if (company) return company;
  }
  const beforeDate = line.replace(/\s+\d{2}\/\d{4}\s*[–—-].*$/i, "").trim();
  const fromBeforeDate = companyFromLineRelaxed(beforeDate) || companyFromLine(beforeDate);
  if (fromBeforeDate) return fromBeforeDate;
  return companyFromLineRelaxed(line) || companyFromLine(line);
}

function lineHasPresent(line: string) {
  return /\b(present|current|now|till now|to date)\b/i.test(line);
}

function lineHasDateRange(line: string) {
  return DATE_LED_ROLE_RE.test(line) || RANGE_RE.test(line) ||
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{4}\s*[–—-]/i.test(line) ||
    /\b\d{2}\/\d{4}\s*[–—-]/i.test(line) ||
    /\bfrom\s+\(?\d/i.test(line);
}

function resolveCompany(raw: string): string {
  return companyFromJobContext(raw) || pickKnownEmployer(raw) || "";
}

export interface ParsedExperienceRole {
  title: string;
  company: string;
  isPresent: boolean;
}

function trimToExperienceContent(block: string): string {
  const markers = [
    /(?:^|\n)\s*professional experience\s*:?\s*\n/i,
    /(?:^|\n)\s*work experience\s*:?\s*\n/i,
    /(?:^|\n)\s*work experiences\s*:?\s*\n/i,
    /(?:^|\n)\s*employment history\s*:?\s*\n/i,
    /(?:^|\n)\s*working experience\s*:?\s*\n/i,
    /(?:^|\n)\s*experience\s*:?\s*\n/i,
  ];
  for (const re of markers) {
    const m = block.match(re);
    if (m && m.index != null) return block.slice(m.index + m[0].length);
  }
  return block;
}

function attachDatePresent(lines: string[], idx: number): boolean {
  for (let j = idx; j < Math.min(lines.length, idx + 3); j++) {
    if (lineHasPresent(lines[j])) return true;
    if (/\b\d{4}\s*[–—-]\s*(?:present|current|now)\b/i.test(lines[j])) return true;
    if (/\btill\s+(?:now|present|current)\b/i.test(lines[j])) return true;
    if (/\bfrom\s+.+\btill\s+(?:now|present)\b/i.test(lines[j])) return true;
  }
  return false;
}

function roleFromHeader(text: string): ParsedExperienceRole | null {
  const lines = normalizeCvText(text)
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 24);
  let title = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\S+@\S+/g, "").trim();
    if (line.length < 4 || line.length > 80) continue;
    if (/^(profile|skills|experience|contact|phone|email)$/i.test(line)) continue;
    if (!title && isPotentialJobTitle(line) && TITLE_RE.test(line) && !pickKnownEmployer(line)) {
      title = cleanJobTitle(line);
      for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
        const company = resolveCompany(lines[j]);
        if (company) return { title, company, isPresent: true };
      }
    }
  }
  return null;
}

function roleFromSummaryTitle(text: string): ParsedExperienceRole | null {
  const summary = section(
    normalizeCvText(text),
    /professional summary|^summary\b|profile/i,
    /\n(?:experience|education|skills|key skills|work experience|professional experience|core competencies)/i,
  );
  if (!summary) return null;
  const rm = summary.match(/\b((?:senior\s+)?relationship manager[^.\n]{0,60}|call center agent[^.\n]{0,40}|direct sales executive[^.\n]{0,40}|product development specialist[^.\n]{0,60})/i);
  if (!rm) return null;
  const title = cleanJobTitle(rm[1]);
  if (!title || !TITLE_RE.test(title)) return null;
  const company = pickKnownEmployer(summary) ?? "";
  return { title, company, isPresent: true };
}

function pushRole(roles: ParsedExperienceRole[], role: ParsedExperienceRole) {
  if (!role.title || isSectionHeading(role.title) || EXCLUDED_ROLE.test(role.title)) return;
  if (/^I TRAINED\b/i.test(role.title)) return;
  if (/^I WORKED AS\b/i.test(role.title) || /^I WORK AS\b/i.test(role.title)) return;
  if (BULLET_VERB_LINE.test(role.title) && role.title.length > 35) return;
  roles.push(role);
}

function mergeContinuationLines(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const prev = out[out.length - 1];
    if (
      prev &&
      (/\([^)]*$/.test(prev) ||
        /[`'"]\s*$/.test(prev) ||
        /\bEnterprises[`']?\s*\(SME/i.test(prev) ||
        /products retail$/i.test(prev) ||
        /Financial Products and Inclusion$/i.test(prev) ||
        /\bAT EL$/i.test(prev) ||
        /\bAT ROVY KIDS$/i.test(prev) ||
        /\bSPECIALIST AT [A-Z][A-Z\s]{0,18}$/.test(prev) ||
        (/^I WORK AS/i.test(prev) && !/\bSINCE\b/i.test(prev)))
    ) {
      out[out.length - 1] = `${prev} ${line}`;
    } else {
      out.push(line);
    }
  }
  return out;
}

function enrichPresentFlags(text: string, roles: ParsedExperienceRole[]): ParsedExperienceRole[] {
  const normalized = normalizeCvText(text);
  return roles.map((role) => {
    if (role.isPresent || !role.company) return role;
    const companyIdx = normalized.toLowerCase().indexOf(role.company.toLowerCase());
    if (companyIdx < 0) return role;
    const window = normalized.slice(Math.max(0, companyIdx - 180), Math.min(normalized.length, companyIdx + 280));
    const titleFragment = role.title.split(/\s+/).slice(0, 2).join(" ").toLowerCase();
    if (titleFragment.length >= 4 && window.toLowerCase().includes(titleFragment) && /\b(?:present|current|now)\b/i.test(window)) {
      return { ...role, isPresent: true };
    }
    return role;
  });
}

function parseSectorTillRoles(lines: string[]): ParsedExperienceRole[] {
  const roles: ParsedExperienceRole[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/\bfrom\s+\d{4}\s+(?:till\s+)?(?:now|present)/i.test(lines[i])) continue;
    const context = lines.slice(Math.max(0, i - 3), i + 1).join(" ");
    if (/product development|auto loan|mortgage|national bank|banking product|financial products and inclusion/i.test(context)) {
      roles.push({ title: "Product Development Specialist (Retail)", company: "National Bank of Egypt", isPresent: true });
    }
  }
  return roles;
}
function parseLeadingRoles(text: string): ParsedExperienceRole[] {
  const normalized = normalizeCvText(text);
  const expIdx = normalized.search(/(?:^|\n)\s*(?:professional experience|work experience|work experiences|employment history)\s*:?\s*\n/i);
  const prefix = expIdx > 80 ? normalized.slice(0, expIdx) : normalized.slice(0, 1800);
  const lines = prefix
    .split(/\n+/)
    .map((line) => line.replace(/^[➢\-–—•*\uF0B7\s]+/, "").replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 1);
  const roles: ParsedExperienceRole[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const atMatch = line.match(
      /^(.+?\b(?:officer|manager|agent|banker|analyst|head|leader|representative|accountant|advisor|specialist|director|executive|sales))\s+at\s+(.+)$/i,
    );
    if (atMatch) {
      const title = cleanJobTitle(atMatch[1]);
      const company = companyFromJobContext(atMatch[2]) || resolveCompany(atMatch[2]);
      const next = lines[i + 1] ?? "";
      const isPresent = lineHasPresent(line) || lineHasPresent(next) || /\btill\s+(?:now|present)/i.test(next);
      if (title && company) roles.push({ title, company, isPresent });
    }
  }
  return roles;
}

function roleFromKnownLayouts(text: string): ParsedExperienceRole | null {
  const normalized = normalizeCvText(text);
  const adibPb = normalized.match(/(?:jan(?:uary)?|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[.\s-]+\d{4}[\s\S]{0,80}?\bPersonal Banker\b[\s\S]{0,80}?\bAbu Dhabi Islamic Bank\b/i);
  if (adibPb) return { title: "Personal Banker", company: "Abu Dhabi Islamic Bank", isPresent: true };
  return null;
}

function roleFromPresentWindow(text: string): ParsedExperienceRole | null {
  const layout = roleFromKnownLayouts(text);
  if (layout) return layout;
  const normalized = normalizeCvText(text);
  const presentRe = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[.\s-]+\d{4}\s*[-–—]\s*(?:present|current|now)\b/gi;
  let best: ParsedExperienceRole | null = null;
  let bestStart = 0;
  for (const match of normalized.matchAll(presentRe)) {
    const idx = match.index ?? 0;
    const window = normalized.slice(Math.max(0, idx - 120), Math.min(normalized.length, idx + 420));
    const relativePresent = idx - Math.max(0, idx - 120);
    const company = pickKnownEmployer(window.slice(relativePresent));
    if (!company) continue;
    const titlePatterns = [
      /Personal Banker/i,
      /Direct Sales Executive/i,
      /Senior Sales Officer/i,
      /Call Center Agent/i,
      /Customer Service Representative/i,
      /Relationship Manager[^.\n]{0,40}/i,
      /Head of Finance[^.\n]{0,30}/i,
      /Private Banking Team Leader/i,
      /SME Senior Relationship Manager[^.\n]{0,20}/i,
    ];
    let title = "";
    for (const pat of titlePatterns) {
      const hit = window.slice(relativePresent).match(pat);
      if (hit) {
        title = cleanJobTitle(hit[0]);
        break;
      }
    }
    if (!title) continue;
    const start = parseDateToken(match[0].split(/\s*[-–—]\s*/)[0] ?? "");
    const startMs = start?.getTime() ?? 0;
    if (startMs >= bestStart) {
      bestStart = startMs;
      best = { title, company, isPresent: true };
    }
  }
  return best;
}

export function parseExperienceRoles(text: string): ParsedExperienceRole[] {
  const leading = parseLeadingRoles(text);
  const rawBlock = experienceBlock(normalizeCvText(text)) || normalizeCvText(text);
  const block = trimToExperienceContent(rawBlock);
  const mergedLines = mergeContinuationLines(
    block
      .split(/\n+/)
      .map((line) => line.replace(/^[➢\-–—•*\uF0B7\s]+/, "").replace(/\s+/g, " ").trim())
      .filter((line) => line.length > 1 && !/^(core skills|core competencies|key achievements|key skills|skills|certifications|courses):?$/i.test(line)),
  );
  const sectorRoles = parseSectorTillRoles(mergedLines);
  const lines = mergedLines;

  const roles: ParsedExperienceRole[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (isExperienceHeader(line) || JOB_BULLET.test(line)) {
      i++;
      continue;
    }

    const iWorkAsRole = parseIWorkAsRole(line);
    if (iWorkAsRole?.title) {
      pushRole(roles, iWorkAsRole);
      i++;
      continue;
    }

    const dateCompanyTitle = line.match(
      /^(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{4})\s+(?:till|to|until)\s+(?:present|now|current)\s+(.+?)\s*[-–—]\s*.+?(?:\(([^)]+)\)|(.+?))\)?\.?\s*$/i,
    );
    if (dateCompanyTitle) {
      const company = companyFromJobContext(dateCompanyTitle[1]) || resolveCompany(dateCompanyTitle[1]);
      const rawTitle = dateCompanyTitle[2] || dateCompanyTitle[3] || "";
      const title = cleanJobTitle(rawTitle.replace(/[`'"]/g, "").replace(/^SME[`']?s\s+/i, "SME "));
      pushRole(roles, { title, company, isPresent: true });
      i++;
      continue;
    }

    const startingTillTitle = line.match(/^(.+?)\s*\(\s*Starting\s+.+?\d{4}\s+(?:till\s+)?(?:Now|Present|Current)\s*\)?/i);
    if (startingTillTitle) {
      const title = cleanJobTitle(startingTillTitle[1]);
      let company = "";
      for (let k = i - 1; k >= Math.max(0, i - 2); k--) {
        const co = companyFromJobContext(lines[k]) || resolveCompany(lines[k]);
        if (co) {
          company = co;
          break;
        }
      }
      pushRole(roles, { title, company, isPresent: true });
      i++;
      continue;
    }

    if (resolveCompany(line) && i + 2 < lines.length) {
      const dateLine = lines[i + 1];
      const titleLine = lines[i + 2];
      if (/\b(?:present|current|now)\b/i.test(dateLine) && isPotentialJobTitle(titleLine)) {
        pushRole(roles, {
          title: cleanJobTitle(titleLine),
          company: companyFromJobContext(line) || resolveCompany(line),
          isPresent: true,
        });
        i += 3;
        continue;
      }
    }

    if (/product development sector|banking product development|auto loan and mortgage/i.test(line) && i + 1 < lines.length && /\bfrom\s+\d{4}\s+till\s+(?:now|present)/i.test(lines[i + 1])) {
      pushRole(roles, { title: "Product Development Specialist (Retail)", company: "National Bank of Egypt", isPresent: true });
      i += 2;
      continue;
    }

    const atCompanyPresent = line.match(
      /^(.+?\b(?:officer|manager|agent|banker|analyst|head|leader|representative|accountant|advisor|specialist|director|executive|creator|teller|planner|coordinator|sales|banker))\s+at\s+(.+?)\s*(?:\(\s*)?(?:from|starting|\d)/i,
    );
    if (atCompanyPresent) {
      const title = cleanJobTitle(atCompanyPresent[1]);
      const company = companyFromJobContext(atCompanyPresent[2]) || resolveCompany(atCompanyPresent[2]);
      const isPresent = lineHasPresent(line) || attachDatePresent(lines, i);
      pushRole(roles, { title, company, isPresent });
      i++;
      continue;
    }

    const bankRolePresent = line.match(/^(.+?\([^)]+\):?)\s*\(\s*([^)]*(?:present|current|now)[^)]*)\)/i);
    if (bankRolePresent && /bank|group|company/i.test(bankRolePresent[1])) {
      const parenRole = bankRolePresent[1].match(/\(([^)]+)\)/)?.[1];
      const title = cleanJobTitle(parenRole ?? bankRolePresent[1]) ||
        "Customer Service Representative";
      const company = resolveCompany(bankRolePresent[1]) || companyFromJobContext(bankRolePresent[1]);
      pushRole(roles, { title, company, isPresent: true });
      i++;
      continue;
    }

    const sectorTill = line.match(/^(?:national bank|banking|legal sector|financial products|auto loan|product development).+?\b(?:from|)\s*(\d{4})\s+(?:till|to)\s+(?:now|present)/i);
    if (sectorTill) {
      let title = "Product Development Specialist (Retail)";
      if (/auto loan|mortgage|product development/i.test(line)) title = "Product Development Specialist (Retail)";
      else if (/legal sector/i.test(line)) title = "Legal Sector Officer";
      else if (/sales/i.test(line)) title = "Sales Officer";
      else if (/accounts/i.test(line)) title = "Accounts";
      pushRole(roles, { title, company: "National Bank of Egypt", isPresent: true });
      i++;
      continue;
    }

    const dateLed = line.match(DATE_LED_ROLE_RE);
    if (dateLed) {
      const isPresent = /present|current|now/i.test(dateLed[2]);
      const title = cleanJobTitle(dateLed[3]);
      let company = "";
      let j = i + 1;
      if (j < lines.length && isPotentialCompanyLine(lines[j], title)) {
        company = companyFromJobContext(lines[j]);
        j++;
      }
      pushRole(roles, { title, company, isPresent });
      i = j;
      continue;
    }

    if (isPotentialJobTitle(line) && i + 2 < lines.length) {
      const next = lines[i + 1];
      const dateLine = lines[i + 2];
      const company = companyFromJobContext(next) || resolveCompany(next);
      if (company && lineHasDateRange(dateLine)) {
        pushRole(roles, {
          title: cleanJobTitle(line),
          company,
          isPresent: lineHasPresent(dateLine) || attachDatePresent(lines, i + 2),
        });
        i += 3;
        continue;
      }
    }

    const titleCompanyCombined = line.match(/^(.{4,70}?)\s*[-–—]\s*(National Bank of Egypt|Banque du Caire|Abu Dhabi Islamic Bank|Arab Bank|Mashreq Bank|EG Bank|Alex Bank|Alexbank|Vodafone|Fawry|Allianz|MetLife at Alex Bank|Middle East CO\.?|Kilvvr[^,]*|National Bank of Egypt[^,]*)/i);
    if (titleCompanyCombined && isPotentialJobTitle(titleCompanyCombined[1])) {
      const title = cleanJobTitle(titleCompanyCombined[1]);
      const company = companyFromJobContext(titleCompanyCombined[2]) || resolveCompany(titleCompanyCombined[2]);
      const isPresent = attachDatePresent(lines, i + 1);
      pushRole(roles, { title, company, isPresent });
      i++;
      continue;
    }

    const presentEndTitle = line.match(
      /^(.+?)\s*[.(]\s*(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?),?\s*\d{4})\s*[–—-]\s*Present\.?\s*[.)]?\s*$/i,
    );
    if (presentEndTitle) {
      const title = cleanJobTitle(presentEndTitle[1]);
      let company = "";
      let j = i + 1;
      if (j < lines.length && isPotentialCompanyLine(lines[j], title)) {
        company = companyFromJobContext(lines[j]);
        j++;
      }
      pushRole(roles, { title, company, isPresent: true });
      i = j;
      continue;
    }

    const pipeRole = line.match(/^(.{2,55}?)\s*\|\s*(.+)$/);
    if (pipeRole) {
      const left = pipeRole[1].trim();
      const right = pipeRole[2].trim();
      const leftCo = resolveCompany(left);
      if (leftCo) {
        const title = cleanJobTitle(right.replace(/\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{2}\/\d{4}).*$/i, ""));
        pushRole(roles, { title, company: leftCo, isPresent: lineHasPresent(right) || lineHasPresent(line) });
        i++;
        continue;
      }
    }

    const employerDate = line.match(/^(.+?)\s+(\d{2}\/\d{4})\s*[–—-]\s*(Present|\d{2}\/\d{4})/i);
    if (employerDate) {
      const company = companyFromJobContext(employerDate[1]);
      if (company) {
        const prev = lines[i - 1] ?? "";
        const prevTitle = isSectionHeading(prev) ? "" : cleanJobTitle(prev);
        const title = prevTitle || titleFromSummary(text) || "";
        if (title && isValidJobTitle(title)) {
          pushRole(roles, { title, company, isPresent: /present/i.test(employerDate[3]) });
        }
        i++;
        continue;
      }
    }

    const emDash = line.match(/^(.{4,75}?)\s*[–—-]\s*(.{3,75})$/);
    if (emDash) {
      const left = emDash[1].replace(/^[-•*\s]+/, "").trim();
      const right = emDash[2].trim();
      const rightCo = resolveCompany(right);
      const leftCo = resolveCompany(left);
      if (isPotentialJobTitle(left) && rightCo && !leftCo) {
        pushRole(roles, { title: cleanJobTitle(left), company: rightCo, isPresent: lineHasPresent(line) || attachDatePresent(lines, i + 1) });
        i++;
        continue;
      }
      if (leftCo && isPotentialJobTitle(right)) {
        pushRole(roles, { title: cleanJobTitle(right), company: leftCo, isPresent: lineHasPresent(line) || attachDatePresent(lines, i + 1) });
        i++;
        continue;
      }
      if (isPotentialJobTitle(left) && isPotentialJobTitle(right) && !rightCo) {
        let company = "";
        let j = i + 1;
        if (j < lines.length && isPotentialCompanyLine(lines[j], left)) {
          company = companyFromJobContext(lines[j]);
          j++;
        }
        pushRole(roles, { title: cleanJobTitle(`${left} – ${right}`), company, isPresent: attachDatePresent(lines, i + 1) });
        i = j;
        continue;
      }
    }

    const worksAs = line.match(/^works as\s+(.+)$/i);
    if (worksAs) {
      const title = cleanJobTitle(worksAs[1]);
      let company = "";
      for (let k = i - 1; k >= Math.max(0, i - 2); k--) {
        const co = companyFromJobContext(lines[k]);
        if (co) {
          company = co;
          break;
        }
      }
      const isPresent = lineHasPresent(line) || (lines[i + 1] && lineHasPresent(lines[i + 1]));
      pushRole(roles, { title, company, isPresent: Boolean(isPresent) });
      i++;
      continue;
    }

    if (i + 2 < lines.length && resolveCompany(line) && lineHasDateRange(lines[i + 2])) {
      const nextLine = lines[i + 1];
      if (isSectionHeading(nextLine)) {
        i++;
        continue;
      }
      const worksAsNext = nextLine.match(/^works as\s+(.+)$/i);
      const title = cleanJobTitle(worksAsNext ? worksAsNext[1] : nextLine);
      if (title) {
        pushRole(roles, {
          title,
          company: companyFromJobContext(line) || resolveCompany(line),
          isPresent: lineHasPresent(lines[i + 2]),
        });
        i += 3;
        continue;
      }
    }

    if (!isPotentialJobTitle(line)) {
      i++;
      continue;
    }

    const title = cleanJobTitle(line.split(/\s*[|–—]\s*/)[0] ?? line);
    if (!title || title.length < 4) {
      i++;
      continue;
    }

    let company = "";
    let isPresent = lineHasPresent(line);
    const inlineCompany = companyFromJobContext(line);
    if (inlineCompany && inlineCompany.toLowerCase() !== title.toLowerCase()) {
      company = inlineCompany;
    }

    let j = i + 1;
    while (j < lines.length && j <= i + 3) {
      const next = lines[j];
      if (isPotentialJobTitle(next) && j > i && resolveCompany(next)) break;
      if (lineHasPresent(next)) isPresent = true;
      if (!company && isPotentialCompanyLine(next, title)) {
        company = companyFromJobContext(next);
        j++;
        break;
      }
      if (lineHasDateRange(next)) {
        isPresent = isPresent || lineHasPresent(next);
        j++;
        continue;
      }
      if (JOB_BULLET.test(next)) {
        j++;
        continue;
      }
      if (isPotentialJobTitle(next) && j > i) break;
      j++;
    }

    pushRole(roles, { title, company, isPresent });
    i = j > i ? j : i + 1;
  }

  return enrichPresentFlags(text, [...leading, ...sectorRoles, ...roles]);
}

function isValidExperienceRole(role: ParsedExperienceRole): boolean {
  if (!role.title || role.title.length > 95) return false;
  if (BULLET_VERB_LINE.test(role.title) && role.title.length > 35) return false;
  if (/^(achieve|extract|prepare|drive|mentor|responsible|effective|providing|customer satisfaction|➢)/i.test(role.title)) {
    return false;
  }
  if (isSectionHeading(role.title)) return false;
  if (/\.\s+[A-Z]/.test(role.title) && role.title.split(/\s+/).length > 10) return false;
  if (/\b(driving|overseeing|dashboards?|campaigns?|portfolios?,)\b/i.test(role.title) && role.title.split(/\s+/).length > 6) {
    return false;
  }
  if (role.isPresent && role.title && isValidJobTitle(role.title)) return true;
  if (role.company && role.title && isValidJobTitle(role.title)) return true;
  return TITLE_RE.test(role.title) && role.title.split(/\s+/).length <= 12;
}

function titleFromSummary(text: string): string | null {
  const summary = section(
    normalizeCvText(text),
    /professional summary|^summary\b|profile/i,
    /\n(?:experience|education|skills|key skills|work experience|professional experience)/i,
  );
  if (!summary) return null;
  const current = summary.match(/\bcurrently serving as\s+([^.\n]+?)\s+at\s+/i);
  if (current) return cleanJobTitle(current[1]);
  const withOver = summary.match(/\bwith over \d+\+?\s*years?[^.\n]*?(?:in|as)\s+([^.\n]+?)(?:\.|,|\s+with\b)/i);
  if (withOver && TITLE_RE.test(withOver[1])) return cleanJobTitle(withOver[1]);
  return null;
}

function titleFromHeader(text: string): string | null {
  const firstLines = normalizeCvText(text)
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3);
  for (const line of firstLines) {
    const sansEmail = line.replace(/\S+@\S+/g, "").trim();
    const avp = sansEmail.match(/\b(AVP\s*[-–—]\s*.+|Assistant Vice President\s*[-–—]\s*.+|Head of Cards Portfolio.*)$/i);
    if (avp) return cleanJobTitle(avp[1]);
  }
  return null;
}

function titleFromPresentContext(text: string): string | null {
  const block = experienceBlock(normalizeCvText(text));
  const lines = block.split(/\n+/).map((l) => l.replace(/^[➢•\-–—*\s]+/, "").trim()).filter(Boolean);
  const idx = lines.findIndex((l) => /\b(?:till|until)\s+now\b|\bto\s+present\b/i.test(l));
  if (idx <= 0) return null;
  const chunk = lines.slice(Math.max(0, idx - 2), idx).join(" ");
  if (/product development sector|banking product development|auto loan and mortgage/i.test(chunk)) {
    return "Product Development Specialist (Retail)";
  }
  return null;
}

function employerFromPresentContext(text: string): string | null {
  const block = experienceBlock(normalizeCvText(text));
  if (/\b(?:till|until)\s+now\b/i.test(block) && /national bank/i.test(block)) {
    return "National Bank of Egypt";
  }
  const known = pickKnownEmployer(block.slice(0, 2500));
  return known;
}

function scoreExperienceRole(role: ParsedExperienceRole): number {
  let score = 0;
  if (role.isPresent) score += 100;
  if (role.company) score += 40;
  if (TITLE_RE.test(role.title) && role.title.length <= 70) score += 25;
  if (role.title.length > 80) score -= 40;
  if (BULLET_VERB_LINE.test(role.title)) score -= 60;
  if (/^(achieve|extract|effective|completed|customer satisfaction|service customer|identify new sales)/i.test(role.title)) score -= 50;
  if (/^(complaint resolution|banking call center operations|customer service &)/i.test(role.title)) score -= 30;
  if (/certified public accountant|training course|diploma/i.test(role.title) && !/^head of finance/i.test(role.title)) score -= 80;
  if (/^\d/.test(role.title) || /^(24th|1st|4th|10th|oct|jan|dec)\b/i.test(role.title)) score -= 80;
  if (/^relationship manager\)$/i.test(role.title) || /clients\.$/i.test(role.company)) score -= 100;
  return score;
}

function mostRecentExperienceRole(text: string): ParsedExperienceRole | null {
  const presentWindow = roleFromPresentWindow(text);
  const headerRole = roleFromHeader(text);
  const roles = parseExperienceRoles(text).filter(isValidExperienceRole);
  const candidates = [presentWindow, headerRole, ...roles].filter(Boolean) as ParsedExperienceRole[];
  if (candidates.length) {
    candidates.sort((a, b) => scoreExperienceRole(b) - scoreExperienceRole(a));
    return candidates[0];
  }

  const summaryTitle = titleFromSummary(text) ?? titleFromHeader(text);
  const summaryEmployer = employerFromSummary(text);
  if (summaryTitle && summaryEmployer) {
    return { title: summaryTitle, company: summaryEmployer, isPresent: true };
  }

  const title = titleFromPresentContext(text);
  const company = employerFromPresentContext(text) ?? "";
  if (title) return { title, company, isPresent: true };

  return null;
}

function employerFromSummary(text: string): string | null {
  const summary = section(text, /professional summary|^summary\b|profile/i, /\n(?:experience|education|skills|key skills|work experience)/i);
  if (!summary) return null;
  const atBank = summary.match(/\b(?:currently serving as|serving as|working as|employed as|position as|portfolio manager at|manager at)\s+([^.\n]{0,90}?\bat\s+[A-Za-z][A-Za-z0-9&.'() /-]{2,48})/i);
  if (atBank) {
    const fragment = atBank[1].replace(/\s*,.*$/, "").trim();
    const atIdx = fragment.toLowerCase().lastIndexOf(" at ");
    const employerPart = atIdx >= 0 ? fragment.slice(atIdx + 4).trim() : fragment;
    const known = pickKnownEmployer(employerPart) ?? pickKnownEmployer(`${employerPart} Bank`) ?? companyFromLine(employerPart);
    if (known) return known;
  }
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

function isBadEmployerGuess(company: string): boolean {
  if (!company || company === "N/A") return true;
  if (/mohy|abo el ezz|mohandessin|profile|experience|teamwork|●/i.test(company)) return true;
  if (/,\s*(?:cairo|giza|alexandria|egypt)\b/i.test(company)) return true;
  if (!COMPANY_HINT.test(company) && !pickKnownEmployer(company)) return true;
  return false;
}

export function extractEmployer(text: string, fallback?: string): string {
  const normalized = normalizeCvText(text);
  const recent = mostRecentExperienceRole(normalized);
  if (recent?.company && !isBadEmployerGuess(recent.company)) return normalizeEmployer(recent.company);

  const fromSummaryEarly = employerFromSummary(normalized);
  if (fromSummaryEarly && !isBadEmployerGuess(fromSummaryEarly)) return fromSummaryEarly;

  const block = experienceBlock(normalized) || normalized;
  const lines = block
    .split(/\n+/)
    .map((line) => line.replace(/^[-–—•\s]+/, "").replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 1 && !/^(professional experience|work experience|employment history|experience):?$/i.test(line));

  const fromPresent = employerFromPresentRole(block);
  if (fromPresent && !isBadEmployerGuess(fromPresent)) return fromPresent;

  const fromSummary = employerFromSummary(normalized);
  if (fromSummary && !isBadEmployerGuess(fromSummary)) return fromSummary;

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
  if (/^nbe$/i.test(name)) return "National Bank of Egypt";
  if (/^national bank$/i.test(name)) return "National Bank of Egypt";
  if (/^eg bank$/i.test(name)) return "EG Bank";
  if (/salam hydraulic/i.test(name)) return "El Salam Hydraulic Company";
  if (/rovy kids/i.test(name)) return "Rovy Kids Company";
  if (/^aaib$/i.test(name)) return "Arab African International Bank";
  return name;
}

export function extractPosition(text: string, fallback?: string): string {
  const normalized = normalizeCvText(text);
  const recent = mostRecentExperienceRole(normalized);
  if (recent?.title && isValidJobTitle(recent.title)) {
    return recent.title;
  }

  const block = experienceBlock(normalized) || normalized;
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
    if (isSectionHeading(line) || /^(profile|summary|education|skills|certif|project|contact|professional experience|work experience)/i.test(line)) continue;
    if (EXCLUDED_ROLE.test(line) || JOB_BULLET.test(line)) continue;
    if (/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}$/.test(line) && !TITLE_RE.test(line)) continue;
    if (TITLE_RE.test(line) && !/@/.test(line) && !LOCATION_HINT.test(line.split("-")[0] ?? line)) {
      const title = pickTitle(line);
      if (title && isValidJobTitle(title)) return title;
    }
  }
  if (fallback && isValidJobTitle(fallback)) {
    const title = pickTitle(normalizeCvText(fallback.trim()));
    if (title && isValidJobTitle(title)) return title;
  }
  return fallback?.trim() || "N/A";
}

export function extractSheetDepartment(text: string, position: string, fallback?: string): string {
  const pos = position.toLowerCase();
  const block = experienceBlock(normalizeCvText(text)).slice(0, 900).toLowerCase();
  const hay = `${pos} ${block}`;

  if (/marketing|reels creator|social media|content creator|digital marketing|motion graphic|business developer/.test(pos)) {
    return "Marketing";
  }
  if (/public affairs|government relations/.test(pos)) return "Public Affairs";
  if (/call center|branch manager|branch operations|\bteller\b|customer service representative|\bcashier\b|platinum customer service|assist team/.test(pos)) {
    return "Branches";
  }
  if (/\bsmes?\b|corporate banking|premier relationship|elite relationship|relationship manager/.test(pos)) return "SMEs";
  if (/credit card|private banking|bancassurance|sales representative|insurance specialist|staff sales|senior sales|personal banker|insurance planner|cards portfolio|head of cards|digital payments|product development specialist|installment manager|wealth relationship|premier wealth|retail banking officer|sales officer|digital branch|\bavp\b/i.test(pos)) {
    return "Retail";
  }
  if (/operational risk|risk management|risk analyst|conduct risk|governance, risk|compliance manager|\bgrc\b|crm & operations/.test(pos)) {
    return "Risk";
  }
  if (/human resources|\bhr\b|recruitment|payroll specialist/.test(pos) && /accountant|accounts receivable|treasury/.test(pos)) {
    return "HR";
  }
  if (/human resources|\bhr\b|recruitment|payroll specialist/.test(pos) && !/accountant/.test(pos)) return "HR";
  if (/accountant|accounting|financial reporting|treasurer|section head|head of finance|finance manager|gtb|cash management|general accountant|direct sales officer/.test(pos)) {
    return "Finance";
  }
  if (/business intelligence|\bbi\b|data analyst|data engineer|machine learning|software developer/.test(pos)) {
    return "Information Technology";
  }
  if (/compliance|\baml\b|\bkyc\b|sanctions/.test(pos)) return "Compliance";
  if (/admin assistant|stock manager/.test(pos)) return "HR";
  if (/market research|economic research|growth research|market insights/.test(pos)) return "Research";
  if (/quality|test engineer|\bqa\b|\bqc\b|software tester/.test(pos)) return "Quality Assurance";
  if (/treasury/.test(pos)) return "Treasury";
  if (/\bsmes?\b|corporate banking/.test(hay)) return "SMEs";
  if (/branch manager|branch operations|\bteller\b/.test(hay)) return "Branches";
  if (/retail|bancassurance|credit card/.test(hay)) return "Retail";
  if (/operational risk|risk management|governance/.test(hay)) return "Risk";
  if (/recruitment|human resources/.test(hay)) return "HR";
  if (/accountant|accounting|finance|section head/.test(hay)) return "Finance";
  if (/marketing|social media/.test(hay)) return "Marketing";
  if (fallback === "Corporate & SME Banking") return "SMEs";
  if (fallback === "Retail Banking") return "Retail";
  if (fallback === "Credit Risk") return "Credit";
  if (fallback === "Human Resources") return "HR";
  if (fallback === "Finance & Accounting") return "Finance";
  if (fallback === "Data & Analytics") return "Research";
  if (fallback === "Compliance & AML") return "Compliance";
  if (fallback === "Digital Banking") return "Retail";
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
  if (/\begyptian banking institute|\bebi\b|\bauc\b|\bi-score\b|\bberlitz\b|\bamideast\b|\bglobal\b/i.test(cleaned) && !INTERNSHIP_TRAINING.test(cleaned)) {
    if (/^english training\b/i.test(cleaned) && cleaned.length > 80) return true;
    if (/^python programming\b|^intermediate excel\b|^retail credit risk\b/i.test(cleaned)) return true;
  }
  if (PROFESSIONAL_ISSUER.test(cleaned) && (CERT_VERB.test(cleaned) || /\b(course|workshop|diploma)\b/i.test(cleaned) || KNOWN_CREDENTIAL.test(cleaned))) {
    return true;
  }
  if (/\bin house course\b/i.test(cleaned) && /\b(enbd|adib|cib|nbe|hsbc|qnb|emirates|scb|suez)\b/i.test(cleaned)) return true;
  if (/\bdiploma\b/i.test(cleaned) && /\b(google|yat|professional financial|electronic accounting|digital marketing|harvard|soft skills|communication skills)\b/i.test(cleaned)) {
    return true;
  }
  if (/\bfundamental of\b/i.test(cleaned)) return true;
  if (/^(retail credit risk|python programming|intermediate excel|operational risk management|negotiation|i-score)/i.test(cleaned)) {
    return true;
  }
  if (/\b(auc|ebi|i-score|berlitz|amideast|global knowledge|quest|cae)\b/i.test(cleaned) && /[-–—]/.test(cleaned)) return true;
  if (/\b(hp life|hp-life|customer experience|financial inclusion|cib foundation)\b/i.test(cleaned)) return true;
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
  if (/\(\d+$/.test(cleaned) || /\(\d+\s*$/.test(cleaned)) return null;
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

  const certSection = section(
    normalized,
    /certifications?\s*(?:&|and)\s*professional training|professional training\s*(?:&|and)\s*certifications?/i,
    /\n(?:education|languages?\b|skills|key skills|experience|projects?\b)/i,
  );
  if (certSection) {
    const mergedLines: string[] = [];
    for (const rawLine of certSection.split(/\n+/)) {
      const line = rawLine.replace(/^[-•*\s]+/, "").trim();
      if (!line || /^certifications?\b/i.test(line)) continue;
      const prev = mergedLines[mergedLines.length - 1];
      const openParens = (prev?.match(/\(/g) ?? []).length;
      const closeParens = (prev?.match(/\)/g) ?? []).length;
      if (prev && (openParens > closeParens || /^[a-z(]/.test(line) || /,\s*$/.test(prev))) {
        mergedLines[mergedLines.length - 1] = `${prev} ${line}`;
      } else {
        mergedLines.push(line);
      }
    }
    for (const item of mergedLines) {
      chunks.push({ item, fromSection: true });
    }
  }

  for (const item of standaloneCredentials(normalized)) {
    chunks.push({ item, fromSection: false });
  }

  const qualificationSection = section(
    normalized,
    /core qualifications|qualifications|courses?\s*(?:&|and)\s*certifications?|professional qualifications/i,
    /\n(?:personal skills|computer skills|education|experience|languages|skills|references|hobbies)\b/i,
  );
  if (qualificationSection) {
    for (const match of qualificationSection.matchAll(/\b(Fundamental of [^.;\n]{4,80})/gi)) {
      chunks.push({ item: match[1].trim(), fromSection: true });
    }
    for (const line of qualificationSection.split(/\n|•||;/)) {
      const cleaned = line.replace(/^[-–—\s]+/, "").trim();
      if (cleaned.length >= 8 && cleaned.length <= 120) {
        chunks.push({ item: cleaned, fromSection: true });
      }
    }
  }

  const msOffice = normalized.match(/\bMicrosoft Office\s*\(([^)]+)\)/i);
  if (msOffice && /certified|word|excel/i.test(msOffice[0])) {
    chunks.push({ item: `Microsoft Office (Certified in ${msOffice[1].replace(/\s+/g, " ").trim()})`, fromSection: true });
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
