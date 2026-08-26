import { MISSING_FIELD } from "./nexus-field-values";

const NAME_BAN =
  /banking|insurtech|fintech|digital|quality|control|agile|delivery|government|healthcare|tools|technologies|core skills|key achievements|azure|devops|selenium|python|java|summary|professional|experience|education|objective|degree|canal|finance|operations|customer|service|trade|leader|manager|officer|analyst|developer|engineer|banker|consultant|supervisor|director|accountant|specialist|coordinator|representative|administrator|executive|assistant|intern|trainee|graduate|bachelor|master|unknown|personal|results|driven|seeking|good|excellent|very|suez|bank|hotmail|gmail|outlook|yahoo|linkedin|resume|curriculum|delivering|delivered|proficient|conducted|conducting|storytelling|training|sessions|supporting|support|centers|centres|crm|handling|ensuring|collaborat|developing|maintaining|providing|skilled|experienced|qualified|knowledge|expertise|proficiency|fluent|successful|effective|efficient|accomplished|innovative|creative|strategic|capable|responsible|motivated|dedicated|dynamic|proven|ability|capabilities|negotiat|communicat|implement|coordinat|facilitat|organiz|prepar|analyz|monitor|supervis|demonstrat|participat|assist|perform|execut|design|build|improv|optim|streamlin|present|report|plan|schedul|review|process|resolv|identif|evaluat|recommend|establish|strengthen|enhanc|leverag|utiliz|payable|receivable|full-cycle|full cycle|manage full|banque du caire|arab african|national bank of egypt|first abu dhabi|kantar|ipsos/i;

const MONTH_ABBR =
  /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i;

const NAME_PREPOSITIONS = /\b(in|on|at|for|with|through|during|about|into|from|to|by|as|the|and|or|of|an|a)\b/i;

const VERB_LED_NAME =
  /^(delivering|delivered|conducted|conducting|proficient|managing|handled|handling|ensuring|collaborat\w*|develop\w*|creat\w*|maintain\w*|provid\w*|support\w*|lead\w*|achiev\w*|implement\w*|coordinat\w*|facilitat\w*|organiz\w*|prepar\w*|analyz\w*|analys\w*|monitor\w*|supervis\w*|demonstrat\w*|participat\w*|assist\w*|perform\w*|execut\w*|design\w*|build\w*|improv\w*|optim\w*|streamlin\w*|negotiat\w*|communicat\w*|present\w*|report\w*|plan\w*|schedul\w*|review\w*|process\w*|resolv\w*|identif\w*|evaluat\w*|recommend\w*|establish\w*|strengthen\w*|enhanc\w*|leverag\w*|utiliz\w*|using|working|serving|seeking|looking|aiming|experienced|skilled|certified|qualified|dynamic|motivated|dedicated|results|proven|strong|excellent|highly|successful|effective|efficient|knowledgeable|responsible|capable|accomplished|innovative|creative|strategic|fluent|familiar|competent|adept|seasoned|well|ability|knowledge|experience|expertise|proficiency|training|conducting|storytelling|open|navigate|tailored|exceeding|ensuring)\b/i;

const SKILL_ACRONYMS = new Set([
  "crm",
  "ux",
  "ui",
  "api",
  "sql",
  "hr",
  "it",
  "qa",
  "qc",
  "pm",
  "bi",
  "ai",
  "ml",
  "erp",
  "sap",
  "kpi",
  "roi",
  "seo",
  "sem",
  "aws",
  "gcp",
  "css",
  "html",
]);

const NON_NAME_NOUNS = new Set([
  "centers",
  "center",
  "centres",
  "centre",
  "services",
  "service",
  "solutions",
  "solution",
  "operations",
  "operation",
  "department",
  "departments",
  "systems",
  "system",
  "programs",
  "program",
  "sessions",
  "session",
  "skills",
  "skill",
  "tools",
  "tool",
  "platforms",
  "platform",
  "support",
  "storytelling",
  "training",
  "framework",
  "frameworks",
  "assessment",
  "assessments",
  "eligibility",
  "lending",
  "underwriting",
  "collateral",
  "disbursement",
  "repayment",
  "portfolio",
  "portfolios",
  "mortgage",
  "mortgages",
  "loan",
  "loans",
  "credit",
  "credits",
  "risk",
  "risks",
  "compliance",
  "treasury",
  "settlement",
  "reconciliation",
  "accounting",
  "reporting",
  "regulatory",
  "policy",
  "policies",
  "procedure",
  "procedures",
  "documentation",
  "verification",
  "validation",
  "approval",
  "authorization",
  "onboarding",
  "origination",
  "servicing",
  "collection",
  "recovery",
  "impairment",
  "provision",
  "liquidity",
  "capital",
  "facility",
  "facilities",
  "covenant",
  "guarantee",
  "guarantees",
  "security",
  "securities",
  "interest",
  "margin",
  "revenue",
  "profit",
  "budget",
  "forecast",
  "payment",
  "payments",
  "channel",
  "channels",
  "digital",
  "mobile",
  "online",
  "customer",
  "customers",
  "client",
  "clients",
  "merchant",
  "merchants",
  "borrower",
  "borrowers",
  "lender",
  "lenders",
  "applicant",
  "applicants",
  "beneficiary",
  "beneficiaries",
  "stakeholder",
  "stakeholders",
  "shareholder",
  "shareholders",
  "investor",
  "investors",
  "syndication",
  "refinancing",
  "restructuring",
  "amortization",
  "installment",
  "installments",
  "instalment",
  "instalments",
  "drawdown",
  "rollover",
  "maturity",
  "tenor",
  "workflow",
  "workflows",
  "process",
  "processes",
  "module",
  "modules",
  "function",
  "functions",
  "section",
  "sections",
  "division",
  "divisions",
  "unit",
  "units",
  "initiative",
  "initiatives",
  "strategy",
  "strategies",
  "objective",
  "objectives",
  "target",
  "targets",
  "metric",
  "metrics",
  "indicator",
  "indicators",
  "performance",
  "quality",
  "governance",
  "audit",
  "audits",
  "control",
  "controls",
  "monitoring",
  "management",
  "analysis",
  "analytics",
  "insight",
  "insights",
  "research",
  "market",
  "markets",
  "product",
  "products",
  "pricing",
  "promotion",
  "promotions",
  "campaign",
  "campaigns",
  "acquisition",
  "retention",
  "conversion",
  "engagement",
  "experience",
  "relationship",
  "relationships",
  "acquisition",
  "cross",
  "selling",
  "upselling",
  "referral",
  "referrals",
  "renewal",
  "renewals",
  "renewal",
]);

const GIVEN_NAME_HINTS = new Set([
  "amr",
  "mohamed",
  "mohammed",
  "muhammad",
  "ahmed",
  "mahmoud",
  "mahmud",
  "ali",
  "hassan",
  "hussein",
  "hussien",
  "ibrahim",
  "youssef",
  "yousef",
  "mustafa",
  "mostafa",
  "khaled",
  "omar",
  "karim",
  "tarek",
  "tareq",
  "hossam",
  "ashraf",
  "samir",
  "nabil",
  "walid",
  "rami",
  "sherif",
  "sharif",
  "gamal",
  "ehab",
  "ihab",
  "essam",
  "isam",
  "fathy",
  "galal",
  "badr",
  "bakr",
  "abd",
  "abdo",
  "fatima",
  "mariam",
  "maryam",
  "sara",
  "sarah",
  "nour",
  "heba",
  "menna",
  "mena",
  "yasmin",
  "yasmine",
  "rania",
  "dina",
  "salma",
  "layla",
  "nada",
  "hala",
  "reem",
  "mai",
  "may",
  "noha",
  "passant",
  "habiba",
  "abdallah",
  "abdullah",
  "abdel",
  "abdul",
  "abdelfattah",
  "abdelfatah",
  "abdulrahman",
  "abdelrahman",
  "abdelaziz",
  "abdulaziz",
  "abdalla",
  "abdalla",
  "sayed",
  "saeed",
  "said",
  "salem",
  "saleh",
  "khalil",
  "khalid",
  "hamza",
  "hamdi",
  "hamdy",
  "anwar",
  "farid",
  "farouk",
  "fouad",
  "fuad",
  "magdy",
  "magdi",
  "reda",
  "riad",
  "ryad",
  "wael",
  "waell",
  "yasser",
  "yaser",
  "yahia",
  "yehia",
  "zaki",
  "zaky",
  "emad",
  "imad",
  "adel",
  "adil",
  "amira",
  "amira",
  "amany",
  "eman",
  "imane",
  "hisham",
  "hesham",
  "islam",
  "eslam",
  "tamer",
  "tamr",
  "mohsen",
  "mousa",
  "musa",
  "nader",
  "nagwa",
  "nagy",
  "naji",
  "nagib",
  "naguib",
  "osama",
  "usama",
  "ramy",
  "rana",
  "samy",
  "sami",
  "sabry",
  "saber",
  "saber",
  "tawfik",
  "tawfiq",
  "younes",
  "younis",
  "younes",
  "ziad",
  "zyad",
]);

function hasGivenNameHint(parts: string[]): boolean {
  return parts.some((part) => {
    const lower = part.toLowerCase();
    if (GIVEN_NAME_HINTS.has(lower)) return true;
    if (/^abdel/i.test(part) || /^abdul/i.test(part) || /^abd/i.test(part)) return true;
    if (/^el-/i.test(part) || /^al-/i.test(part)) return true;
    return false;
  });
}

function isDomainPhrase(parts: string[]): boolean {
  if (!parts.length) return true;
  const domainHits = parts.filter((part) => NON_NAME_NOUNS.has(part.toLowerCase())).length;
  if (domainHits === 0) return false;
  if (domainHits === parts.length) return true;
  return !hasGivenNameHint(parts);
}

const NAME_NOISE = /^(cv|resume|updated|final|new|copy|pdf|doc|docx|txt|draft|page|contact|profile|pm|qa|qc|hr|it|soc|swe|intern|tg|eg|egypt|cairo|giza|alex|docx|doc)$/i;

const NON_NAME_TOKENS = new Set([
  "good",
  "very",
  "excellent",
  "degree",
  "canal",
  "suez",
  "bank",
  "finance",
  "trade",
  "operations",
  "leader",
  "manager",
  "officer",
  "analyst",
  "developer",
  "engineer",
  "banker",
  "professional",
  "summary",
  "customer",
  "service",
  "personal",
  "graduate",
  "bachelor",
  "master",
  "unknown",
  "and",
  "the",
  "of",
  "for",
  "with",
  "from",
  "hotmail",
  "gmail",
  "outlook",
  "yahoo",
  "resume",
  "curriculum",
  "vitae",
  "processed",
  "standby",
  "letters",
  "handled",
  "delivered",
  "managed",
  "commercial",
  "international",
  "credit",
  "guarantee",
  "reels",
  "creator",
  "berlitz",
  "institute",
  "arabic",
  "native",
  "egyptian",
  "mohandessin",
  "lotus",
  "settlement",
  "avp",
  "jop",
  "description",
  "process",
  "speed",
  "potential",
  "opportunity",
  "writing",
  "formally",
  "express",
  "tenure",
  "insurance",
  "achievement",
  "solutions",
  "saved",
  "costs",
  "while",
  "increasing",
  "profits",
  "advance",
  "career",
  "continuously",
  "kilvvr",
  "orascom",
  "holding",
  "budget",
  "submissions",
  "shareholders",
  "analysis",
  "product",
  "cpa",
  "anti",
  "money",
  "laundering",
  "aml",
  "fluent",
  "academy",
  "certified",
  "scientist",
  "epsilon",
  "reduction",
  "turnaround",
  "internal",
  "regulations",
  "standards",
  "team",
  "head",
  "senior",
  "processor",
  "exceeding",
  "million",
  "delivering",
  "delivered",
  "proficient",
  "conducted",
  "conducting",
  "storytelling",
  "training",
  "sessions",
  "session",
  "support",
  "supporting",
  "crm",
  "centers",
  "center",
  "centres",
  "centre",
  "ux",
  "ui",
  "skilled",
  "experienced",
  "qualified",
  "knowledge",
  "expertise",
  "proficiency",
  "fluent",
  "successful",
  "effective",
  "efficient",
  "capable",
  "responsible",
  "motivated",
  "dedicated",
  "dynamic",
  "proven",
  "ability",
  "capabilities",
  "collaborated",
  "collaborating",
  "developed",
  "developing",
  "creating",
  "maintaining",
  "providing",
  "leading",
  "achieving",
  "implementing",
  "coordinating",
  "facilitating",
  "organizing",
  "preparing",
  "analyzing",
  "monitoring",
  "supervising",
  "demonstrating",
  "participating",
  "assisting",
  "performing",
  "executing",
  "designing",
  "building",
  "improving",
  "optimizing",
  "negotiating",
  "communicating",
  "presenting",
  "reporting",
  "planning",
  "scheduling",
  "reviewing",
  "processing",
  "resolving",
  "identifying",
  "evaluating",
  "recommending",
  "establishing",
  "strengthening",
  "enhancing",
  "leveraging",
  "utilizing",
  "using",
  "working",
  "serving",
  "seeking",
  "looking",
  "aiming",
  "handling",
  "handled",
  "ensuring",
  "managing",
  "managed",
  "core",
  "competencies",
  "competency",
  "microsoft",
  "access",
  "excel",
  "word",
  "powerpoint",
  "office",
  "outlook",
  "windows",
  "google",
  "adobe",
  "photoshop",
]);

export function isIdToken(token: string): boolean {
  if (/\d/.test(token)) return true;
  if (/^[a-f]{8,}$/i.test(token)) return true;
  return false;
}

function titleCaseName(token: string): string {
  if (/^[A-Z]\.$/.test(token)) return token.toUpperCase();
  if (token === token.toUpperCase() && token.length > 1) {
    return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
  }
  return token
    .split("-")
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part))
    .join("-");
}

export function normalizeNameLine(line: string): string {
  const stripped = line.replace(/[\u200E\u200F\u202A-\u202E\uFEFF‏]/g, "").trim();
  const segment = (stripped.split(/[,|]/)[0]?.trim() ?? stripped).split(/\s+[|–-]\s+/)[0]?.trim() ?? stripped;
  const words = segment.split(/\s+/).filter(Boolean);
  const looksLikeNameHeader =
    segment === segment.toUpperCase() &&
    /[A-Z]/.test(segment) &&
    words.length >= 2 &&
    words.length <= 5 &&
    !/[,.;:]/.test(segment) &&
    words.every((w) => w.length <= 24 && /^[A-Z.'-]+$/.test(w));
  if (looksLikeNameHeader) {
    return words.map((word) => titleCaseName(word)).join(" ");
  }
  return segment;
}

export function cleanPersonName(raw: string | undefined | null): string {
  if (!raw) return "";
  const tokens = raw
    .replace(/[\u200E\u200F\u202A-\u202E\uFEFF‏]/g, "")
    .replace(/[_/\\]+/g, " ")
    .replace(/\.(pdf|docx|doc|txt)$/i, "")
    .replace(/\b(19|20)\d{2}\b/g, " ")
    .replace(/\b(cv|c\.?v\.?|resume|updated|final|new|copy|draft|tg)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((token) => token.replace(/^[^A-Za-z]+|[^A-Za-z.'-]+$/g, ""))
    .filter((token) => token.length >= 2 || /^[A-Z]\.$/.test(token))
    .filter((token) => !isIdToken(token) && !NAME_NOISE.test(token) && !NAME_BAN.test(token));

  return tokens.slice(0, 5).map(titleCaseName).join(" ").replace(/\s+/g, " ").trim();
}

export function isRejectedNameCandidate(name: string | undefined | null): boolean {
  const cleaned = cleanPersonName(name);
  if (!cleaned) return true;
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 2 && parts.every((part) => MONTH_ABBR.test(part))) return true;
  if (parts.length >= 3 && parts.every((part) => MONTH_ABBR.test(part))) return true;
  if (/^(manage|acquire|recognize|recognized|accounts|financial|clear)\b/i.test(cleaned)) return true;
  if (VERB_LED_NAME.test(cleaned)) return true;
  if (NAME_PREPOSITIONS.test(cleaned)) return true;
  if (/\b(training|sessions|storytelling|proficient|delivering|conducted|supporting|support|centers|centres|competencies|competency|microsoft|access|excel|powerpoint|outlook|windows|photoshop)\b/i.test(cleaned)) {
    return true;
  }
  if (parts.some((part) => SKILL_ACRONYMS.has(part.toLowerCase()))) return true;
  if (parts.some((part) => NON_NAME_NOUNS.has(part.toLowerCase()))) return true;
  if (isDomainPhrase(parts)) return true;
  if (/^key achievements$/i.test(cleaned)) return true;
  if (parts.length >= 3 && !hasGivenNameHint(parts) && parts.every((part) => part.length > 4 && /^[A-Z][a-z'-]+$/.test(part))) {
    return true;
  }
  if (/^(mr|mrs|ms|dr)\.?\s+\S+$/i.test(cleaned) && parts.length <= 2) return true;
  if (parts.length === 2 && /^(mr|mrs|ms|dr)\.?$/i.test(parts[0] ?? "")) return true;
  if (parts.some((part) => /ing$/i.test(part) && part.length > 7 && !/^sterling$/i.test(part))) return true;
  return false;
}

export function isLikelyPersonName(name: string | undefined | null): boolean {
  const cleaned = cleanPersonName(name);
  if (isRejectedNameCandidate(cleaned)) return false;
  const parts = cleaned.split(" ").filter(Boolean);
  if (parts.length < 2 || parts.length > 5) return false;
  if (/^(mr|mrs|ms|dr)\.?$/i.test(parts[0] ?? "")) return false;
  if (NAME_BAN.test(cleaned)) return false;
  if (parts.some((part) => NON_NAME_TOKENS.has(part.toLowerCase()))) return false;
  const nameLike = parts.filter((part) => /^[A-Za-z][a-zA-Z.'-]{1,}$/.test(part) || /^[A-Z]\.$/.test(part));
  return nameLike.length >= 2;
}

export function nameFromFileName(fileName?: string): string | null {
  if (!fileName) return null;
  const base = fileName
    .replace(/^.*[/\\]/, "")
    .replace(/\.(pdf|docx?|txt)$/i, "")
    .replace(/\(\d+\)/g, " ")
    .replace(/['']s?\b/g, " ")
    .replace(/[._-]+/g, " ")
    .replace(/\b(tg|eg|egypt|cv|resume|accounting|finance|new|updated|final|research|analyst|deputy|flowcv|apr26|pdf|docx|doc)\b/gi, " ")
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[- ]?\d{2,4}\b/gi, " ")
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/gi, " ")
    .replace(/\b\d{4,6}\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const cleaned = cleanPersonName(base);
  return isLikelyPersonName(cleaned) ? cleaned : null;
}

export function nameFromEmailLocal(email?: string): string | null {
  if (!email) return null;
  let local = email.split("@")[0] ?? "";
  local = local.replace(/\d+$/g, "").replace(/[._-]+/g, " ");
  const cleaned = cleanPersonName(local);
  return isLikelyPersonName(cleaned) ? cleaned : null;
}

const NAME_SOURCE_WEIGHT: Record<string, number> = {
  labeled: 100,
  header: 85,
  filename: 55,
  email: 45,
  linkedin: 35,
  stored: 25,
  fallback: 5,
};

export function pickBestPersonName(
  candidates: (string | null | undefined)[],
  sources?: string[],
): string {
  let bestScore = -1;
  let bestName = "";

  candidates.forEach((candidate, index) => {
    if (!candidate) return;
    const cleaned = cleanPersonName(candidate);
    if (!isLikelyPersonName(cleaned)) return;
    const parts = cleaned.split(/\s+/).filter(Boolean).length;
    const source = sources?.[index] ?? (index === 0 ? "stored" : "fallback");
    const score = (NAME_SOURCE_WEIGHT[source] ?? 10) + parts;
    if (score > bestScore) {
      bestScore = score;
      bestName = cleaned;
    }
  });

  if (bestName) return bestName;
  return MISSING_FIELD;
}

export function candidateKeys(name: string, email?: string): string[] {
  const keys: string[] = [];
  const emailKey = email?.trim().toLowerCase();
  if (emailKey) keys.push(`email:${emailKey}`);
  const nameKey = cleanPersonName(name).toLowerCase();
  if (nameKey) keys.push(`name:${nameKey}`);
  return keys;
}
