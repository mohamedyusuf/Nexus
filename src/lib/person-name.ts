const NAME_BAN =
  /banking|insurtech|fintech|digital|quality|control|agile|delivery|government|healthcare|tools|technologies|core skills|azure|devops|selenium|python|java|summary|professional|experience|education|objective|degree|canal|finance|operations|customer|service|trade|leader|manager|officer|analyst|developer|engineer|banker|consultant|supervisor|director|accountant|specialist|coordinator|representative|administrator|executive|assistant|intern|trainee|graduate|bachelor|master|unknown|personal|results|driven|seeking|good|excellent|very|suez|bank|hotmail|gmail|outlook|yahoo|linkedin|resume|curriculum/i;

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

export function isLikelyPersonName(name: string | undefined | null): boolean {
  const cleaned = cleanPersonName(name);
  const parts = cleaned.split(" ").filter(Boolean);
  if (parts.length < 2 || parts.length > 5) return false;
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
    .replace(/\b(tg|eg|egypt|cv|resume|accounting|finance|new|updated|final)\b/gi, " ");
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

  for (const candidate of candidates) {
    const cleaned = cleanPersonName(candidate);
    if (cleaned.split(/\s+/).filter(Boolean).length >= 2) return cleaned;
  }
  return "Unknown Candidate";
}

export function candidateKeys(name: string, email?: string): string[] {
  const keys: string[] = [];
  const emailKey = email?.trim().toLowerCase();
  if (emailKey) keys.push(`email:${emailKey}`);
  const nameKey = cleanPersonName(name).toLowerCase();
  if (nameKey) keys.push(`name:${nameKey}`);
  return keys;
}
