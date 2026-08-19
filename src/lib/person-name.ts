const NAME_BAN =
  /banking|insurtech|fintech|digital|quality|control|agile|delivery|government|healthcare|tools|technologies|core skills|azure|devops|selenium|python|java/i;
const NAME_NOISE = /^(cv|resume|updated|final|new|copy|pdf|doc|docx|draft|page|contact|profile|pm|qa|qc|hr|it|soc|swe|intern)$/i;

export function isIdToken(token: string): boolean {
  if (/\d/.test(token)) return true;
  if (/^[a-f]{8,}$/i.test(token)) return true;
  return false;
}

function titleCaseName(token: string): string {
  if (/^[A-Z]\.$/.test(token)) return token.toUpperCase();
  return token
    .split("-")
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part))
    .join("-");
}

export function cleanPersonName(raw: string | undefined | null): string {
  if (!raw) return "";
  const tokens = raw
    .replace(/[_/\\]+/g, " ")
    .replace(/\.(pdf|docx|doc|txt)$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((token) => token.replace(/^[^A-Za-z]+|[^A-Za-z.'-]+$/g, ""))
    .filter((token) => token.length >= 2 || /^[A-Z]\.$/.test(token))
    .filter((token) => !isIdToken(token) && !NAME_NOISE.test(token) && !NAME_BAN.test(token));

  return tokens.slice(0, 5).map(titleCaseName).join(" ").replace(/\s+/g, " ").trim();
}

export function candidateKeys(name: string, email?: string): string[] {
  const keys: string[] = [];
  const emailKey = email?.trim().toLowerCase();
  if (emailKey) keys.push(`email:${emailKey}`);
  const nameKey = cleanPersonName(name).toLowerCase();
  if (nameKey) keys.push(`name:${nameKey}`);
  return keys;
}
