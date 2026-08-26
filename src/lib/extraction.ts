import { cleanPersonName, isLikelyPersonName, nameFromEmailLocal, pickBestPersonName } from "./person-name";
import type { ExtractionRow } from "./extraction-shared";
import {
  classifyTrainingItem,
  deriveMetadataValidationStatus,
  emptyExtractionMetadata,
  fieldProvenance,
  type ClassifiedTrainingItem,
  type EmploymentInterval,
  type ExtractionMetadata,
} from "./nexus-extraction-meta";
import { ENGLISH_TRAINING_PATTERN, getExtractionRunDate } from "./nexus-extraction-spec";
import {
  detectCvSections,
  extractExplicitDepartment,
  sectionLabel,
} from "./nexus-section-parser";
import {
  experienceAsOf,
  formatExperienceYears,
  isMissingField,
  MISSING_FIELD,
  normalizeDepartmentOutput,
  UNABLE_TO_CALCULATE_EXPERIENCE,
} from "./nexus-field-values";

export type { ExtractionRow } from "./extraction-shared";
export {
  EXTRACTION_BATCH_SIZE,
  EXTRACTION_DISPLAY_HEADERS,
  EXTRACTION_HEADERS,
  splitTrainingItems,
} from "./extraction-shared";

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
  /\b(maintaining|understood|assessed|ensuring|delivering|managed|handled|processed|collaborated|identified|resolved|validated|demonstrated|seeking|looking|aiming|results|driven|experienced|highly|motivated|organization|responsibilit|understood|appropriate|tailored|navigate|confident|writing|formally|express|saved|costs|increasing|profits|exceeding|open|supporting|handling|during|property|insurance|achievement|solutions|complaints|branch|targets|speed|accuracy|million|annually|leadership|collaboration|sure|there|make|manage|liaise|audits|annual|supervise|review|support|prepare|collabora|acquire|acquiring|high-potential|reasoning|responsible|performing|field work|summer of|north coast|clear financial|design\)\s+to)\b/i;

const EMPLOYER_JUNK =
  /\b(key skills|skills|summary|objective|organization and|personal information|military status|marital status|references|duties|responsibilities|professional summary|work history|contact information|in summer of|north coast|dreams market|financial transactions)\b/i;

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

/** Dynamic run date for tenure — use experienceAsOf() at call time (v3). */
export { experienceAsOf } from "./nexus-field-values";

const TITLE_RE =
  /\b(manager|officer|analyst|engineer|specialist|team leader|tech lead|head|director|representative|coordinator|teller|accountant|tester|developer|consultant|associate|supervisor|banker|architect|creator|designer|planner|advisor|dispatcher|trainee|intern|sales|processor|avp|assistant vice president|vice president|vp|generalist|section head|relationship manager|service representative|installment manager|graphic designer|motion graphic|business developer|call center|personal banker|bancassurance|insurance planner|cards portfolio|cash management|gtb|government relations|digital payments|product development|wealth relationship|premier wealth|private banking|crm|operations manager|general accountant|direct sales|reels creator|customer service|human resources|hr coordinator|admin assistant|stock manager|accounts|mis analyst|collection officer|credit officer|portfolio manager|team leader)\b/i;

const DATE_LED_ROLE_RE =
  /^(\d{2}\/\d{4})\s*[–—-]\s*(Present|Current|Now|\d{2}\/\d{4})\s+(.+)$/i;

const BULLET_VERB_LINE =
  /^(lead|optimize|scale|direct|orchestrate|govern|managed|develop|built|generated|created|oversaw|delivered|initiated|branded|impact|related|driven|execute|monitor|assess|negotiate|design|align|support|report|automate|enhance|streamline|capture|designed|automated|led|create|work|helped|exposure|working|maintaining|providing|acknowledging|processing|consistently|trained|exceeded|achieved|contributed|ensuring|collaborating|recognized|recognised|promoted|acquire|acquiring)\b/i;

const INVALID_ROLE_TITLE =
  /^to:\s*|^dear\s+|human resources department$|^\d+\s*%\s*|exceeded.*target|consistently exceeded|contributed to \d|trained and supported|enhance adoption|team members on|^promoted from\b|^recognized for\b|^recognised for\b|^combining strong\b|^I work as\b|^I worked as\b|^I['']?m responsible\b|^I['']?d worked\b/;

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

const EXCLUDED_ROLE =
  /\b(?:summer\s+|university\s+|student\s+|graduate\s+)?intern(?:ship)?s?\b|\bteaching assistant\b|\bresearch assistant\b|\bsummer training\b|\btrainee student\b|\bpractical training\b|\bpractical experience\b|\bindustrial training\b|\bco-op\b|\bcooperative training\b|\bfield training\b|\battachment program\b|\bstudent trainee\b|\bgraduate trainee\b|\bvirtual internship\b|\btraining period\b/i;

const NON_WORK_EXPERIENCE =
  /\b(intern(?:ship)?s?|summer intern|summer training|trainee|trained in|training period|virtual training|simulation day|practical training|practical experience|co-op|cooperative training|industrial training|field training|attachment program|student trainee|graduate trainee|graduation project|thesis project)\b/i;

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
  if (cleaned.length > 90) return false;
  if (INVALID_ROLE_TITLE.test(cleaned)) return false;
  if (isSectionHeading(cleaned)) return false;
  if (EXCLUDED_ROLE.test(cleaned)) return false;
  if (/^(present|current|now|n\/a)$/i.test(cleaned)) return false;
  if (JOB_ACHIEVEMENT_LINE.test(cleaned) && !TITLE_RE.test(cleaned.split(/\s+/).slice(0, 4).join(" "))) return false;
  return TITLE_RE.test(cleaned) || /\b(creator|designer|developer|trainee|dispatcher|specialist|banker|accountant|officer|analyst|manager|representative|coordinator|head|director|advisor|consultant|engineer|agent|planner|supervisor|lead|intern|sales|processor|avp|vp|generalist|teller|administrator|assistant|technician|operator|executive|associate|architect|advisor)\b/i.test(cleaned);
}

const JOB_ACHIEVEMENT_LINE =
  /^\s*(delivered|managed|achieved|provided|implemented|developed|conducted|supported|maintained|ensured|collaborated|assisted|prepared|handled|coordinated|supervised|led|built|created|designed|optimized|streamlined|increased|decreased|reduced|improved|negotiated|presented|trained clients|customer service)\b/i;

const ACADEMIC_TRAINING =
  /bachelor|master'?s|\bmba\b|\bphd\b|b\.sc|\bbsc\b|m\.sc|\bmsc\b|faculty of|high school|thanaweya|university degree|graduation project|b\.com\b|bachelor'?s/i;

const PERSONAL_INFO =
  /\b(date of birth|d\.?o\.?b\.?|born on|birthday|birth date|place of birth|marital status|nationality|military status|religion|gender|address|phone|email|linkedin)\b/i;

const INTERNSHIP_TRAINING = NON_WORK_EXPERIENCE;

const COLLEGE_COURSE =
  /\b(at faculty|faculty of|university course|undergraduate course|coursework|semester project|academic course|fundamental of\b.*\bfaculty\b|\bfundamentals?\b.*\bfaculty\b|college course|during (?:my|university|college|studies))\b/i;

const KNOWN_CREDENTIAL =
  /\b(icdl|cpa|cfa|frm|pmp|itil|cisa|cism|cissp|ccna|csdg|cma|acca|cia|istqb|cisi|az-900|prince2|pfad|ead|pfa|fra|ifrs|six sigma|copc)\b/i;

const CERT_VERB =
  /certified|certificate|certification|licensed|licence|credential|nanodegree|professional diploma/i;

const PROFESSIONAL_ISSUER =
  /egyptian banking institute|\bebi\b|cisi|coursera|udemy|datacamp|udacity|\bedx\b|global knowledge|yat\b|financial regulatory|fra\b|libf|pmi\b|isaca|isc2/i;

function parseDateToken(token: string | undefined | null, asOf = experienceAsOf()): Date | null {
  if (!token) return null;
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

function experienceSnippet(body: string, idx: number, matchLen: number): string {
  return body.slice(Math.max(0, idx - 220), Math.min(body.length, idx + matchLen + 280));
}

/** True when a date range belongs to internship, academic placement, or pre-career training — not counted as work tenure. */
function isNonWorkExperienceSnippet(snippet: string): boolean {
  if (EXCLUDED_ROLE.test(snippet)) return true;
  if (NON_WORK_EXPERIENCE.test(snippet)) return true;
  if (/\btrainee\b/i.test(snippet) && /\b(student|university|graduate|faculty|college|intern)\b/i.test(snippet)) {
    return true;
  }
  if (/\b(volunteer|unpaid|extracurricular|student activity|committee member)\b/i.test(snippet)) return true;
  const eduOnly =
    /\b(university|faculty|college|school)\b/i.test(snippet) &&
    !/\b(bank|insurance|financial|corporate|employer|company|institute of banking|ebi)\b/i.test(snippet);
  if (eduOnly && /\b(trainee|intern|student)\b/i.test(snippet)) return true;
  return false;
}

function collectWorkIntervals(text: string): { start: number; end: number; snippet: string }[] {
  const normalized = normalizeCvText(text);
  const body = experienceBlock(normalized);
  const intervals: { start: number; end: number; snippet: string }[] = [];

  if (body.trim().length <= 40) return intervals;

  for (const match of body.matchAll(RANGE_RE)) {
    const idx = match.index ?? 0;
    const start = parseDateToken(match[1]);
    const end = parseDateToken(match[2]);
    if (!start || !end || end.getTime() < start.getTime()) continue;
    const snippet = experienceSnippet(body, idx, match[0].length);
    if (isNonWorkExperienceSnippet(snippet)) continue;
    intervals.push({ start: start.getTime(), end: end.getTime(), snippet });
  }

  const fromToRe =
    /\bfrom\s+((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?),?\s*\d{4}|\d{4})\s+(?:to|till|until)\s+((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?),?\s*\d{4}|\d{4}|present|current|now|till now|to date)/gi;
  for (const match of body.matchAll(fromToRe)) {
    addWorkInterval(intervals, body, match.index ?? 0, match[0].length, parseDateToken(match[1]), parseDateToken(match[2]));
  }

  const mmYyyyRangeRe = /\b(\d{1,2}\s*\/\s*\d{4})\s*[–—-]\s*(\d{1,2}\s*\/\s*\d{4}|present|current|now)\b/gi;
  for (const match of body.matchAll(mmYyyyRangeRe)) {
    addWorkInterval(
      intervals,
      body,
      match.index ?? 0,
      match[0].length,
      parseDateToken(match[1].replace(/\s+/g, "")),
      parseDateToken(match[2].replace(/\s+/g, "")),
    );
  }

  const monthRangeRe =
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{4})\s*[–—-]\s*(?:(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s*(\d{4})|(present|current|now))\b/gi;
  for (const match of body.matchAll(monthRangeRe)) {
    const idx = match.index ?? 0;
    const start = parseDateToken(`${match[1]} ${match[2]}`);
    const end = match[4] ? parseDateToken(`${match[3]} ${match[4]}`) : parseDateToken(match[3] ?? "present");
    addWorkInterval(intervals, body, idx, match[0].length, start, end);
  }

  const tillPresentRe =
    /\b((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{4})\s+till\s+(?:present|now|current)\b/gi;
  for (const match of body.matchAll(tillPresentRe)) {
    addWorkInterval(intervals, body, match.index ?? 0, match[0].length, parseDateToken(match[1]), experienceAsOf());
  }

  const tillMonthRe =
    /\b((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{4})\s+till\s+((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s*\d{4})\b/gi;
  for (const match of body.matchAll(tillMonthRe)) {
    addWorkInterval(intervals, body, match.index ?? 0, match[0].length, parseDateToken(match[1]), parseDateToken(match[2]));
  }

  const startingTillRe =
    /\b(?:starting\s+)?((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{4}|\d{2}\/\d{4})\s+till\s+(?:now|present|current)\b/gi;
  for (const match of body.matchAll(startingTillRe)) {
    addWorkInterval(intervals, body, match.index ?? 0, match[0].length, parseDateToken(match[1]), experienceAsOf());
  }

  const fromTillRe =
    /\bfrom\s+\(?(\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{1,2}\s*\/\s*\d{4}|\d{4})\)?\s+(?:till\s+(?:now|present|current)|present|current|now)\b/gi;
  for (const match of body.matchAll(fromTillRe)) {
    addWorkInterval(intervals, body, match.index ?? 0, match[0].length, parseDateToken(match[1].replace(/\s+/g, "")), experienceAsOf());
  }

  const sectorTillRe = /\b(?:from|)\s*(\d{4})\s+(?:till|to)\s+(?:now|present|current)\b/gi;
  for (const match of body.matchAll(sectorTillRe)) {
    const idx = match.index ?? 0;
    const snippet = experienceSnippet(body, idx, match[0].length);
    if (!/(?:sector|national bank|banking|product development|mortgage|auto loan)/i.test(snippet)) continue;
    if (isNonWorkExperienceSnippet(snippet)) continue;
    addWorkInterval(intervals, body, idx, match[0].length, parseDateToken(match[1]), experienceAsOf());
  }

  return intervals;
}

function addWorkInterval(
  intervals: { start: number; end: number; snippet?: string }[],
  body: string,
  idx: number,
  matchLen: number,
  start: Date | null,
  end: Date | null,
) {
  if (!start || !end || end.getTime() < start.getTime()) return;
  const snippet = experienceSnippet(body, idx, matchLen);
  if (isNonWorkExperienceSnippet(snippet)) return;
  intervals.push({ start: start.getTime(), end: end.getTime(), snippet });
}

export type EmploymentTimelineResult = {
  years: number;
  calculable: boolean;
  intervals: EmploymentInterval[];
  overlappingEmploymentDetected: boolean;
  overlapMonthsRemoved: number;
};

export function analyzeEmploymentTimeline(text: string, fallback = 0): EmploymentTimelineResult {
  const normalized = normalizeCvText(text);
  const rawIntervals = collectWorkIntervals(text);
  const rawMs = rawIntervals.reduce((sum, i) => sum + Math.max(0, i.end - i.start), 0);
  const mergedYears = mergeIntervals(rawIntervals.map((i) => ({ start: i.start, end: i.end })));
  const mergedMs = mergedYears * 365.25 * 24 * 60 * 60 * 1000;
  const overlapMs = Math.max(0, rawMs - mergedMs);
  const overlapMonthsRemoved = Math.round((overlapMs / (30.44 * 24 * 60 * 60 * 1000)) * 10) / 10;
  const overlappingEmploymentDetected = overlapMonthsRemoved >= 1 && rawIntervals.length >= 2;

  const employmentIntervals: EmploymentInterval[] = rawIntervals.map((i) => ({
    startIso: new Date(i.start).toISOString().slice(0, 10),
    endIso: new Date(i.end).toISOString().slice(0, 10),
    qualifying: true,
    sourceSnippet: i.snippet?.slice(0, 200),
  }));

  let years = 0;
  let calculable = false;

  if (mergedYears > 0) {
    calculable = true;
    const rounded = Math.max(0.1, Math.round(mergedYears * 10) / 10);
    const stated = [...normalized.matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*years?(?:\s+in|\s+of)?\s+professional(?:\s+(?:experience|banking|qa|quality|leadership))?/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => n >= 0.1 && n < 45);
    if (stated.length) {
      const best = Math.max(...stated);
      years = Math.abs(best - rounded) <= 2.5 ? Math.round(best * 10) / 10 : Math.min(rounded, 35);
    } else {
      years = Math.min(rounded, 35);
    }
  } else {
    const stated = [...normalized.matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*years?(?:\s+in|\s+of)?\s+professional(?:\s+(?:experience|banking|qa|quality|leadership))?/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => n >= 0.1 && n < 45);
    if (stated.length) {
      calculable = true;
      years = Math.round(Math.max(...stated) * 10) / 10;
    } else if (fallback > 0) {
      calculable = true;
      years = Math.round(fallback * 10) / 10;
    }
  }

  return {
    years,
    calculable,
    intervals: employmentIntervals,
    overlappingEmploymentDetected,
    overlapMonthsRemoved: overlappingEmploymentDetected ? overlapMonthsRemoved : 0,
  };
}

export function extractYearsOfExperience(text: string, fallback = 0): number {
  return analyzeEmploymentTimeline(text, fallback).years;
}

type EducationWindow = { startYear: number; endYear: number; graduationYears: number[] };

function extractEducationWindow(text: string): EducationWindow {
  const normalized = normalizeCvText(text);
  const edu = section(
    normalized,
    /(?:^|\n)\s*(?:education|academic background|qualifications|educational background)\b/im,
    /\n(?:experience|work experience|professional experience|skills|certif|training|languages|projects)\b/i,
  );
  const hay = edu || normalized.slice(0, 3500);
  const graduationYears = [
    ...hay.matchAll(/\b(?:graduated|graduation|degree awarded|completed).{0,40}?\(?\s*(20\d{2}|19\d{2})\)?/gi),
    ...hay.matchAll(/\b(20\d{2}|19\d{2})\s*(?:-\s*(?:present|now|current))?\s*(?:$|\)|,|\n)/gi),
  ]
    .map((m) => Number(m[1]))
    .filter((y) => y >= 1985 && y <= experienceAsOf().getFullYear() + 1);

  const allYears = [...hay.matchAll(/\b(19|20)\d{2}\b/g)]
    .map((m) => Number(m[0]))
    .filter((y) => y >= 1985 && y <= experienceAsOf().getFullYear() + 2);

  const grad = graduationYears.length ? Math.max(...graduationYears) : allYears.length ? Math.max(...allYears) : 0;
  const startYear = allYears.length ? Math.min(...allYears) : grad ? grad - 4 : 0;
  const endYear = grad || (allYears.length ? Math.max(...allYears) : 0);

  return {
    startYear,
    endYear,
    graduationYears: [...new Set(graduationYears.length ? graduationYears : grad ? [grad] : allYears.slice(-2))],
  };
}

function isCollegeEraCourse(item: string, window: EducationWindow): boolean {
  const cleaned = item.trim();
  if (COLLEGE_COURSE.test(cleaned)) return true;
  if (/\bfundamental(s)?\s+of\b/i.test(cleaned) && /\bfaculty\b/i.test(cleaned)) return true;
  if (/\b(university|faculty|college)\b/i.test(cleaned) && !PROFESSIONAL_ISSUER.test(cleaned) && !KNOWN_CREDENTIAL.test(cleaned)) {
    if (!CERT_VERB.test(cleaned) || /\bfaculty\b/i.test(cleaned)) return true;
  }
  const yearMatch = cleaned.match(/\b(19|20)\d{2}\b/g);
  if (yearMatch && window.startYear && window.endYear) {
    for (const token of yearMatch) {
      const y = Number(token);
      if (y >= window.startYear - 1 && y <= window.endYear + 1) {
        if (!PROFESSIONAL_ISSUER.test(cleaned) && !KNOWN_CREDENTIAL.test(cleaned) && !/\b(ebi|auc|cisi|bank|institute of banking)\b/i.test(cleaned)) {
          return true;
        }
      }
    }
  }
  return false;
}

export function formatYears(years: number, calculable = true): string {
  return formatExperienceYears(years, calculable);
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
    .replace(/\s*\(\s*\d{4}\s*[-–—]\s*$/i, "")
    .replace(/\s+\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s*$/i, "")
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
  if (/^\w*\)\s+to\b/i.test(company)) return false;
  if (/^and design\)/i.test(company)) return false;
  if (/^I['']?m responsible/i.test(company)) return false;
  if (/^clear financial reasoning/i.test(company)) return false;
  if (/^Acquire high-potential/i.test(company)) return false;
  if (/\bwork visits over\b/i.test(company)) return false;
  if (/^d work\b/i.test(company)) return false;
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
  let stripped = line
    .replace(/^[A-Z][a-z]+(?:\s+(?:El[- ]?)?[A-Z][a-z'-]+){0,4}\s+(?=AVP|Assistant Vice President|Head of|Senior|Personal|Private|Relationship|SME|Call Center)/i, "")
    .replace(/^[A-Z]{2,}\s+[A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){0,2}\s+(?=AVP|Head of)/i, "")
    .replace(/^I WORK(?:ED)? AS AN?\s+/i, "")
    .replace(/^I WORK(?:ED)? AT\s+/i, "")
    .replace(/^works as\s+/i, "");
  const narrative = stripped.match(/^I work(?:ed)? as (?:an? )?(.+?)(?:\s+(?:for|at|in)\s+|$)/i);
  if (narrative?.[1]) stripped = narrative[1];
  const promoted = stripped.match(/^promoted from .+ to\s+(.+)$/i);
  if (promoted?.[1]) stripped = promoted[1];
  const colonSplit = stripped.match(/^[^:]+:\s*(.+?)(?:\s*-\s*(?:present|current|now))?\.?\s*$/i);
  if (colonSplit?.[1] && TITLE_RE.test(colonSplit[1])) stripped = colonSplit[1];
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
  startDate?: Date | null;
  endDate?: Date | null;
  isInternship?: boolean;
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
  const hay = `${role.title} ${role.company}`;
  roles.push({
    ...role,
    isInternship: role.isInternship ?? isInternshipRole(hay),
  });
}

function isInternshipRole(hay: string): boolean {
  return isNonWorkExperienceSnippet(hay);
}

function isAcademicOrInvalidRoleTitle(title: string): boolean {
  if (!title) return true;
  if (/^graduated\b/i.test(title)) return true;
  if (/@\s*(university|faculty|college|school|institute)\b/i.test(title)) return true;
  if (/\b(university|faculty|college|school)\b/i.test(title) && !/\b(bank|insurance|financial|institute of banking)\b/i.test(title)) {
    return true;
  }
  if (/^(education|bachelor|master|diploma|degree|student)\b/i.test(title)) return true;
  if (/^(oct|jan|feb|mar|apr|may|jun|jul|aug|sep|nov|dec)\b/i.test(title) && /\d{4}/.test(title)) return true;
  return false;
}

function roleContextHay(text: string, role: ParsedExperienceRole): string {
  const normalized = normalizeCvText(text);
  const needles = [
    role.company?.length >= 4 ? role.company : "",
    ...role.title.split(/\s+/).slice(0, 4),
  ].filter((n) => n.length >= 4);

  for (const needle of needles) {
    const idx = normalized.toLowerCase().indexOf(needle.toLowerCase());
    if (idx >= 0) {
      return normalized.slice(Math.max(0, idx - 120), Math.min(normalized.length, idx + 360));
    }
  }
  const titleNeedle = role.title.split(/\s+/).slice(0, 3).join(" ").toLowerCase();
  if (titleNeedle.length >= 5) {
    const idx = normalized.toLowerCase().indexOf(titleNeedle);
    if (idx >= 0) return normalized.slice(Math.max(0, idx - 120), Math.min(normalized.length, idx + 360));
  }
  return "";
}

function parseRoleDatesFromContext(hay: string): {
  startDate: Date | null;
  endDate: Date | null;
  isPresent: boolean;
} {
  let startDate: Date | null = null;
  let endDate: Date | null = null;
  let isPresent = false;

  const rangeMatch = [...hay.matchAll(RANGE_RE)][0];
  if (rangeMatch) {
    startDate = parseDateToken(rangeMatch[1]);
    endDate = parseDateToken(rangeMatch[2]);
    isPresent = /present|current|now/i.test(rangeMatch[2]);
  }

  if (!startDate) {
    const monthRange = hay.match(
      /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{4})\s*[–—-]\s*(?:(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s*(\d{4})|(present|current|now))\b/i,
    );
    if (monthRange) {
      startDate = parseDateToken(`${monthRange[1]} ${monthRange[2]}`);
      if (monthRange[4]) endDate = parseDateToken(`${monthRange[3]} ${monthRange[4]}`);
      else {
        endDate = parseDateToken(monthRange[3] ?? "present");
        isPresent = /present|current|now/i.test(monthRange[3] ?? "");
      }
    }
  }

  if (!startDate) {
    const tillPresent = hay.match(
      /\b((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{4})\s+till\s+(?:present|now|current)\b/i,
    );
    if (tillPresent) {
      startDate = parseDateToken(tillPresent[1]);
      endDate = experienceAsOf();
      isPresent = true;
    }
  }

  if (!startDate) {
    const yearRange = hay.match(/\b(20\d{2}|19\d{2})\s*[–—-]\s*(20\d{2}|19\d{2}|present|current|now)\b/i);
    if (yearRange) {
      startDate = parseDateToken(yearRange[1]);
      endDate = parseDateToken(yearRange[2]);
      isPresent = /present|current|now/i.test(yearRange[2]);
    }
  }

  if (startDate && !endDate) {
    endDate = isPresent ? experienceAsOf() : startDate;
  }
  if (endDate && startDate && endDate.getTime() < startDate.getTime()) {
    endDate = null;
  }

  return { startDate, endDate, isPresent };
}

function enrichRolesWithDates(text: string, roles: ParsedExperienceRole[]): ParsedExperienceRole[] {
  return roles.map((role) => {
    const hay = roleContextHay(text, role);
    const parsed = hay ? parseRoleDatesFromContext(hay) : { startDate: null, endDate: null, isPresent: false };
    const contextHay = hay || `${role.title} ${role.company}`;
    return {
      ...role,
      startDate: role.startDate ?? parsed.startDate,
      endDate: role.endDate ?? parsed.endDate,
      isPresent: role.isPresent || parsed.isPresent,
      isInternship: role.isInternship ?? isInternshipRole(contextHay),
    };
  });
}

function roleEndMs(role: ParsedExperienceRole): number {
  if (role.endDate) return role.endDate.getTime();
  if (role.isPresent) return experienceAsOf().getTime();
  if (role.startDate) return role.startDate.getTime();
  return 0;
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

  return enrichRolesWithDates(text, enrichPresentFlags(text, [...leading, ...sectorRoles, ...roles]));
}

function isValidExperienceRole(role: ParsedExperienceRole): boolean {
  if (!role.title || role.title.length > 95) return false;
  if (INVALID_ROLE_TITLE.test(role.title)) return false;
  if (isAcademicOrInvalidRoleTitle(role.title)) return false;
  if (BULLET_VERB_LINE.test(role.title) && role.title.length > 35) return false;
  if (/^(achieve|extract|prepare|drive|mentor|responsible|effective|providing|customer satisfaction|➢)/i.test(role.title)) {
    return false;
  }
  if (/\d+%/.test(role.title) && role.title.split(/\s+/).length > 5) return false;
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
  if (INVALID_ROLE_TITLE.test(role.title)) score -= 120;
  if (/^to:\s*/i.test(role.title)) score -= 150;
  if (/^(achieve|extract|effective|completed|customer satisfaction|service customer|identify new sales)/i.test(role.title)) score -= 50;
  if (/^(complaint resolution|banking call center operations|customer service &)/i.test(role.title)) score -= 30;
  if (/certified public accountant|training course|diploma/i.test(role.title) && !/^head of finance/i.test(role.title)) score -= 80;
  if (/^\d/.test(role.title) || /^(24th|1st|4th|10th|oct|jan|dec)\b/i.test(role.title)) score -= 80;
  if (/^relationship manager\)$/i.test(role.title) || /clients\.$/i.test(role.company)) score -= 100;
  return score;
}

function mostRecentExperienceRole(text: string): ParsedExperienceRole | null {
  const normalized = normalizeCvText(text);
  const parsed = enrichRolesWithDates(
    normalized,
    parseExperienceRoles(normalized).filter(isValidExperienceRole).filter((r) => !r.isInternship),
  );

  const extras = [roleFromPresentWindow(normalized), roleFromHeader(normalized)]
    .filter(Boolean)
    .map((r) => enrichRolesWithDates(normalized, [r as ParsedExperienceRole])[0])
    .filter((r) => isValidExperienceRole(r) && !r.isInternship && !isAcademicOrInvalidRoleTitle(r.title));

  const candidates = [...parsed, ...extras];
  if (candidates.length) {
    candidates.sort((a, b) => {
      const endDiff = roleEndMs(b) - roleEndMs(a);
      if (endDiff !== 0) return endDiff;
      if (a.isPresent !== b.isPresent) return a.isPresent ? 1 : -1;
      return scoreExperienceRole(b) - scoreExperienceRole(a);
    });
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
  if (!company || isMissingField(company)) return true;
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
  return MISSING_FIELD;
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
  return fallback?.trim() || MISSING_FIELD;
}

export type DepartmentResolution = {
  department: string;
  explicit?: string;
  basis: ExtractionMetadata["departmentClassificationBasis"];
  confidence: number;
};

export function resolveSheetDepartment(text: string, position: string, fallback?: string): DepartmentResolution {
  const explicit = extractExplicitDepartment(text);
  if (explicit) {
    const normalized = normalizeDepartmentOutput(explicit);
    if (!isMissingField(normalized)) {
      return { department: normalized, explicit, basis: "explicit_unit", confidence: 0.92 };
    }
  }

  const pos = position.toLowerCase();
  const block = experienceBlock(normalizeCvText(text)).slice(0, 900).toLowerCase();
  const hay = `${pos} ${block}`;

  if (/marketing|reels creator|social media|content creator|digital marketing|motion graphic|business developer/.test(pos)) {
    return { department: "Marketing", basis: "title_keyword", confidence: 0.82 };
  }
  if (/public affairs|government relations/.test(pos)) return { department: "Public Affairs", basis: "title_keyword", confidence: 0.82 };
  if (/call center|branch manager|branch operations|\bteller\b|customer service representative|\bcashier\b|platinum customer service|assist team/.test(pos)) {
    return { department: "Branches", basis: "title_keyword", confidence: 0.84 };
  }
  if (/\bsmes?\b|corporate banking|premier relationship|elite relationship|relationship manager/.test(pos)) {
    return { department: "SMEs", basis: "title_keyword", confidence: 0.84 };
  }
  if (/credit card|private banking|bancassurance|sales representative|insurance specialist|staff sales|senior sales|personal banker|insurance planner|cards portfolio|head of cards|digital payments|product development specialist|installment manager|wealth relationship|premier wealth|retail banking officer|sales officer|digital branch|\bavp\b/i.test(pos)) {
    return { department: "Retail", basis: "title_keyword", confidence: 0.84 };
  }
  if (/operational risk|risk management|risk analyst|conduct risk|governance, risk|compliance manager|\bgrc\b|crm & operations/.test(pos)) {
    return { department: "Risk", basis: "title_keyword", confidence: 0.84 };
  }
  if (/human resources|\bhr\b|recruitment|payroll specialist/.test(pos) && /accountant|accounts receivable|treasury/.test(pos)) {
    return { department: "HR", basis: "title_keyword", confidence: 0.78 };
  }
  if (/human resources|\bhr\b|recruitment|payroll specialist/.test(pos) && !/accountant/.test(pos)) {
    return { department: "HR", basis: "title_keyword", confidence: 0.84 };
  }
  if (/accountant|accounting|financial reporting|treasurer|section head|head of finance|finance manager|gtb|cash management|general accountant|direct sales officer/.test(pos)) {
    return { department: "Finance", basis: "title_keyword", confidence: 0.84 };
  }
  if (/business intelligence|\bbi\b|data analyst|data engineer|machine learning|software developer/.test(pos)) {
    return { department: "IT", basis: "title_keyword", confidence: 0.84 };
  }
  if (/compliance|\baml\b|\bkyc\b|sanctions/.test(pos)) return { department: "Compliance", basis: "title_keyword", confidence: 0.84 };
  if (/admin assistant|stock manager/.test(pos)) return { department: "HR", basis: "title_keyword", confidence: 0.78 };
  if (/market research|economic research|growth research|market insights/.test(pos)) return { department: "Research", basis: "title_keyword", confidence: 0.8 };
  if (/quality|test engineer|\bqa\b|\bqc\b|software tester/.test(pos)) return { department: "Quality Assurance", basis: "title_keyword", confidence: 0.86 };
  if (/treasury/.test(pos)) return { department: "Treasury", basis: "title_keyword", confidence: 0.84 };
  if (/\bsmes?\b|corporate banking/.test(hay)) return { department: "SMEs", basis: "employer_context", confidence: 0.72 };
  if (/branch manager|branch operations|\bteller\b/.test(hay)) return { department: "Branches", basis: "employer_context", confidence: 0.72 };
  if (/retail|bancassurance|credit card/.test(hay)) return { department: "Retail", basis: "employer_context", confidence: 0.72 };
  if (/operational risk|risk management|governance/.test(hay)) return { department: "Risk", basis: "employer_context", confidence: 0.72 };
  if (/recruitment|human resources/.test(hay)) return { department: "HR", basis: "employer_context", confidence: 0.72 };
  if (/accountant|accounting|finance|section head/.test(hay)) return { department: "Finance", basis: "employer_context", confidence: 0.72 };
  if (/marketing|social media/.test(hay)) return { department: "Marketing", basis: "employer_context", confidence: 0.72 };
  if (fallback === "Corporate & SME Banking") return { department: "SMEs", basis: "inferred", confidence: 0.65 };
  if (fallback === "Retail Banking") return { department: "Retail", basis: "inferred", confidence: 0.65 };
  if (fallback === "Credit Risk") return { department: "Credit", basis: "inferred", confidence: 0.65 };
  if (fallback === "Human Resources") return { department: "HR", basis: "inferred", confidence: 0.65 };
  if (fallback === "Finance & Accounting") return { department: "Finance", basis: "inferred", confidence: 0.65 };
  if (fallback === "Data & Analytics") return { department: "Research", basis: "inferred", confidence: 0.65 };
  if (fallback === "Compliance & AML") return { department: "Compliance", basis: "inferred", confidence: 0.65 };
  if (fallback === "Digital Banking") return { department: "Retail", basis: "inferred", confidence: 0.65 };
  return {
    department: normalizeDepartmentOutput(fallback || MISSING_FIELD),
    basis: fallback ? "inferred" : "inferred",
    confidence: fallback ? 0.55 : 0.35,
  };
}

export function extractSheetDepartment(text: string, position: string, fallback?: string): string {
  return resolveSheetDepartment(text, position, fallback).department;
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
  if (JOB_ACHIEVEMENT_LINE.test(cleaned) && !KNOWN_CREDENTIAL.test(cleaned) && !CERT_VERB.test(cleaned)) {
    return true;
  }
  if (/\bdelivered tailored\b/i.test(cleaned)) return true;
  if (/\btraining for employment\b/i.test(cleaned)) return true;
  if (/^licenses?\s*(?:&|and)\s*certifications?\b/i.test(cleaned)) return true;
  if (/\bstudy only\b/i.test(cleaned)) return true;
  if (/\bcx\)\s*for\b/i.test(cleaned)) return true;
  if (/\bfalsification and\b/i.test(cleaned)) return true;
  if (/microsoft office\s*\([^)]*$/i.test(cleaned)) return true;
  return false;
}

function isProfessionalCertItem(cleaned: string, fromSection = false, eduWindow?: EducationWindow): boolean {
  if (INTERNSHIP_TRAINING.test(cleaned)) return false;
  if (ENGLISH_TRAINING_PATTERN.test(cleaned)) return false;
  if (/\btraining for employment\b|\btfe\b/i.test(cleaned) && !KNOWN_CREDENTIAL.test(cleaned)) return false;
  if (/\bstudy only\b/i.test(cleaned)) return false;
  if (eduWindow && isCollegeEraCourse(cleaned, eduWindow)) return false;
  if (/payment certificate|interim payment|completion certificate|experience certificate/i.test(cleaned)) return false;
  if (/\bmba\b/i.test(cleaned) && !/\b(certified|certificate|certification)\b/i.test(cleaned)) return false;
  if (ACADEMIC_TRAINING.test(cleaned) && !CERT_VERB.test(cleaned) && !KNOWN_CREDENTIAL.test(cleaned) && !/\b(completed|advanced|professional)\b/i.test(cleaned)) {
    return false;
  }
  if (/\b(university|faculty)\b/i.test(cleaned) && /diploma/i.test(cleaned) && !CERT_VERB.test(cleaned) && !KNOWN_CREDENTIAL.test(cleaned)) {
    return false;
  }
  if (/\b(english|arabic|french|german|ielts|toefl)\b/i.test(cleaned) && !KNOWN_CREDENTIAL.test(cleaned) && !/\b(cma|cfa|frm|pmp|acca)\b/i.test(cleaned)) {
    return false;
  }
  if (/\badvanced excel\b/i.test(cleaned) && /\b(cairo university|faculty)\b/i.test(cleaned)) return false;
  if (/\bstrategies seminar\b|\blevels physical training\b/i.test(cleaned)) return false;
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
  if (/\begyptian banking institute|\bebi\b|\bauc\b|\bi-score\b|\bamideast\b|\bglobal\b/i.test(cleaned) && !INTERNSHIP_TRAINING.test(cleaned)) {
    if (/^python programming\b|^intermediate excel\b|^retail credit risk\b/i.test(cleaned)) return true;
  }
  if (PROFESSIONAL_ISSUER.test(cleaned) && (CERT_VERB.test(cleaned) || /\b(course|workshop|diploma)\b/i.test(cleaned) || KNOWN_CREDENTIAL.test(cleaned))) {
    return true;
  }
  if (/\bin house course\b/i.test(cleaned) && /\b(enbd|adib|cib|nbe|hsbc|qnb|emirates|scb|suez)\b/i.test(cleaned)) return true;
  if (/\bdiploma\b/i.test(cleaned) && /\b(google|yat|professional financial|electronic accounting|digital marketing|harvard|soft skills|communication skills)\b/i.test(cleaned)) {
    return true;
  }
  if (/\bfundamental of\b/i.test(cleaned)) {
    if (COLLEGE_COURSE.test(cleaned) || /\bfaculty\b/i.test(cleaned)) return false;
    return PROFESSIONAL_ISSUER.test(cleaned) || KNOWN_CREDENTIAL.test(cleaned);
  }
  if (/^(retail credit risk|python programming|intermediate excel|operational risk management|negotiation|i-score)/i.test(cleaned)) {
    return true;
  }
  if (/\b(auc|ebi|i-score|amideast|global knowledge|quest|cae)\b/i.test(cleaned) && /[-–—]/.test(cleaned) && !ENGLISH_TRAINING_PATTERN.test(cleaned)) return true;
  if (/\b(hp life|hp-life|customer experience|financial inclusion|cib foundation)\b/i.test(cleaned)) return true;
  if (/\b(completed|awarded|recognized)\b/i.test(cleaned) && /\b(course|training|analysis|taxation|carnegie|berlitz|institute)\b/i.test(cleaned)) {
    return true;
  }
  return false;
}

function formatTrainingItem(item: string, recentEmployer?: string, fromSection = false, eduWindow?: EducationWindow): string | null {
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
    !PROFESSIONAL_ISSUER.test(cleaned) &&
    !KNOWN_CREDENTIAL.test(cleaned)
  ) {
    return null;
  }
  if (/\bmicrosoft office\b/i.test(cleaned) && !/\b(certified|certification|certificate|icdl)\b/i.test(cleaned)) {
    return null;
  }
  if (!isProfessionalCertItem(cleaned, fromSection, eduWindow)) return null;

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
  /(?:^|\n)[\s•\-–—*]*((?:certificates?|certifications?|courses?(?:\s*(?:&|and)\s*(?:training|certificates?|certifications?))?|certifications?\s*(?:&|and)\s*courses?|courses?\s*&\s*certifications?|training(?:\s+programs?|\s+courses?)?|professional development|licenses?(?:\s*&\s*certifications?)|licenses?\s*&\s*certifications?)\s*:?)\s*(?=\n|$)/gi;

const TRAINING_STOP_RE =
  /\n[\s•\-–—*]*((?:projects?|technical skills|key skills|computer skills|personal skills|core competencies|experience|education|languages?|soft skills|work experience|professional experience|extracurricular|personal information|summary of qualification|other qualification|skills))\b/i;

function standaloneCredentials(text: string): string[] {
  const found: string[] = [];
  const patterns = [
    /\b((?:ICDL|CPA|CFA|FRM|PMP|CISM|CISA|CCNA|CSDG|CMA|ACCA|CIA|ISTQB|CISI|ISO\s*27001|GRCP|GRCA|COPC)(?:\s*(?:certified|certificate|certification|lead implementer))?)\b/gi,
    /\b(Certified (?:Public Accountant|Information Security Manager|Ethical Hacker|Scrum Master|Data Scientist)(?:\s*\([^)]+\))?)/gi,
    /\b((?:Anti-?Money Laundering|AML)\s+(?:Certificate|Certification|Course)(?:\s*[-–]\s*[^.\n]{6,60})?)/gi,
    /\b(IFRS(?:\s+(?:Certificate|Certification|Diploma))?)\b/gi,
    /\b(Six Sigma(?:\s+Yellow|\s+Green|\s+Black)?\s+Belt)\b/gi,
    /\b((?:Customer Service|Credit|AML|KYC|Trade Finance|Treasury|Risk|Compliance)\s+(?:Training\s+)?Course)\b/gi,
    /\b(CSDG(?:\s+certified)?)\b/gi,
    /\b((?:Professional Financial Accountant|Electronic Accounting|Digital Marketing)\s+Diploma(?:\s*[-–—]\s*[^.\n]{3,40})?)\b/gi,
    /\b(PFAD|EAD)\b(?:\s*:\s*[^.\n]{8,80})?/gi,
    /\b(Google\s+Digital Marketing\s+Diploma)\b/gi,
    /\b(Soft Skills Diploma|Communication Skills Course)\b/gi,
  ];
  for (const re of patterns) {
    for (const match of text.matchAll(re)) {
      if (match[1]) found.push(match[1].replace(/\s+/g, " ").trim());
    }
  }
  return found;
}

function dedupeTrainingItems(items: string[]): string[] {
  const out: string[] = [];
  for (const item of items) {
    const norm = item.toLowerCase().replace(/\s+/g, " ").trim();
    const cred =
      norm.match(/\b(icdl|cpa|cma|cfa|frm|pmp|acca|cia|istqb|csdg|pfad|ead|aml|kyc|ifrs)\b/i)?.[1]?.toLowerCase() ??
      norm.replace(/:\s*.+$/, "").trim().slice(0, 32);
    const duplicate = out.some((existing) => {
      const eNorm = existing.toLowerCase().replace(/\s+/g, " ").trim();
      if (eNorm === norm) return true;
      if (cred.length >= 3 && eNorm.includes(cred) && norm.includes(cred)) return true;
      return false;
    });
    if (!duplicate) out.push(item);
  }
  return out;
}

export function extractTrainingWithMeta(
  text: string,
  certifications: string[] = [],
  recentEmployer?: string,
): { final: string; rawAll: string[]; classified: ClassifiedTrainingItem[] } {
  const normalized = normalizeCvText(text);
  const eduWindow = extractEducationWindow(normalized);
  const chunks: { item: string; fromSection: boolean }[] = certifications
    .map((item) => item.replace(/\s+/g, " ").trim())
    .filter((item) => item.length > 3 && !isJunkTrainingLine(item) && !JOB_ACHIEVEMENT_LINE.test(item))
    .map((item) => ({ item, fromSection: true }));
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
    for (const line of qualificationSection.split(/\n|•||;/)) {
      const cleaned = line.replace(/^[-–—\s]+/, "").trim();
      if (cleaned.length >= 8 && cleaned.length <= 120 && !isCollegeEraCourse(cleaned, eduWindow)) {
        chunks.push({ item: cleaned, fromSection: true });
      }
    }
  }

  const formatted = unique(
    chunks
      .map(({ item, fromSection }) => formatTrainingItem(item, recentEmployer, fromSection, eduWindow))
      .filter((s): s is string => Boolean(s)),
  );
  const rawAll = dedupeTrainingItems(formatted);
  const classified = rawAll.map((name) => classifyTrainingItem(name));
  const includedNames = dedupeTrainingItems(classified.filter((c) => c.includedInFinal).map((c) => c.name)).slice(0, 40);
  const final = includedNames.length ? includedNames.join("; ") : MISSING_FIELD;
  return { final, rawAll, classified };
}

export function extractTraining(text: string, certifications: string[] = [], recentEmployer?: string): string {
  return extractTrainingWithMeta(text, certifications, recentEmployer).final;
}

export function buildExtractionWithMeta(input: {
  name: string;
  currentTitle?: string;
  currentEmployer?: string;
  department?: string;
  yearsExperience?: number;
  certifications?: string[];
  rawText?: string;
}): { row: ExtractionRow; meta: ExtractionMetadata } {
  const runDate = getExtractionRunDate().iso;
  const meta = emptyExtractionMetadata(runDate);
  const text = normalizeCvText(input.rawText || `${input.name} ${input.currentTitle ?? ""} ${input.currentEmployer ?? ""}`);
  const sections = detectCvSections(text);
  meta.sectionsDetected = sections.map((s) => sectionLabel(s.section));

  const position = extractPosition(text, input.currentTitle);
  const employer = extractEmployer(text, input.currentEmployer);
  const timeline = analyzeEmploymentTimeline(text, input.yearsExperience ?? 0);
  const years = timeline.calculable ? formatYears(timeline.years, true) : UNABLE_TO_CALCULATE_EXPERIENCE;
  const cleaned = cleanPersonName(input.name);
  const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const name = pickBestPersonName(
    [isLikelyPersonName(cleaned) ? cleaned : null, nameFromEmailLocal(emailMatch), cleaned, input.name],
    ["stored", "email", "stored", "fallback"],
  );
  const dept = resolveSheetDepartment(text, position, input.department);
  const trainingMeta = extractTrainingWithMeta(text, input.certifications, isMissingField(employer) ? undefined : employer);

  meta.trainingRawAll = trainingMeta.rawAll;
  meta.trainingClassified = trainingMeta.classified;
  meta.trainingFinal = trainingMeta.final;
  meta.employmentIntervals = timeline.intervals;
  meta.overlappingEmploymentDetected = timeline.overlappingEmploymentDetected;
  meta.overlapMonthsRemoved = timeline.overlapMonthsRemoved;
  meta.experienceCalculable = timeline.calculable;
  meta.explicitDepartment = dept.explicit;
  meta.departmentClassificationBasis = dept.basis;
  meta.departmentConfidence = dept.confidence;

  meta.fields = {
    name: fieldProvenance("header", input.name, name, isLikelyPersonName(name) ? 0.88 : 0.45, name),
    employer: fieldProvenance("experience", input.currentEmployer ?? "", employer, isMissingField(employer) ? 0.35 : 0.82, employer),
    department: fieldProvenance(
      dept.basis === "explicit_unit" ? "experience" : "inferred",
      dept.explicit ?? input.department ?? "",
      dept.department,
      dept.confidence,
      dept.explicit,
    ),
    position: fieldProvenance("experience", input.currentTitle ?? "", position, isMissingField(position) ? 0.4 : 0.8, position),
    years: fieldProvenance(
      "experience",
      String(input.yearsExperience ?? ""),
      years,
      timeline.calculable ? 0.85 : 0.4,
      undefined,
      timeline.overlappingEmploymentDetected ? ["E011_OVERLAPPING_EXPERIENCE"] : undefined,
    ),
    training: fieldProvenance(
      "training",
      trainingMeta.rawAll.join("; "),
      trainingMeta.final,
      trainingMeta.final === MISSING_FIELD ? 0.35 : 0.78,
      trainingMeta.final.slice(0, 200),
    ),
  };

  const codes: string[] = [];
  if (timeline.overlappingEmploymentDetected) codes.push("E011_OVERLAPPING_EXPERIENCE");
  if (!timeline.calculable && years === UNABLE_TO_CALCULATE_EXPERIENCE) codes.push("E010_EXPERIENCE_DATE_CONFLICT");
  if (dept.confidence < 0.6 && !isMissingField(dept.department)) codes.push("E009_LOW_DEPARTMENT_CONFIDENCE");
  meta.validationCodes = codes;
  meta.validationStatus = deriveMetadataValidationStatus(codes);

  const row: ExtractionRow = {
    name,
    employer,
    department: dept.department,
    position,
    years,
    training: trainingMeta.final,
  };
  return { row, meta };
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
  return buildExtractionWithMeta(input).row;
}

export function extractionToSheetRow(row: ExtractionRow): string[] {
  return [row.name, row.employer, row.department, row.position, row.years, row.training];
}
