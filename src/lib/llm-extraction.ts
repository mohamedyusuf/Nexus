import { EXPERIENCE_AS_OF, type ExtractionRow } from "./extraction";
import { isLikelyPersonName, cleanPersonName, nameFromFileName } from "./person-name";
import { isOpenRouterEnabled, openRouterChat } from "./openrouter";

const SHEET_DEPARTMENTS = [
  "Retail",
  "SMEs",
  "Branches",
  "Credit",
  "Compliance",
  "Risk",
  "Treasury",
  "Treasury & Markets",
  "Finance/Accounting",
  "Finance/HR",
  "HR",
  "HR/Admin",
  "Information Technology",
  "Quality Assurance",
  "Digital Banking",
  "Research",
  "Operations",
  "Cybersecurity",
  "Data & Analytics",
] as const;

const EMPLOYER_BAD =
  /\b(maintaining|understood|assessed|key skills|leadership and|sure there|organization and|manage annual|focusing on)\b/i;

function asOfLabel(): string {
  return EXPERIENCE_AS_OF.toISOString().slice(0, 10);
}

function buildPrompt(rawText: string, fileName?: string, baseline?: ExtractionRow): string {
  const cv = rawText.slice(0, 14000);
  const hint = fileName ? `\nFilename hint: ${fileName}` : "";
  const base = baseline
    ? `\nRegex baseline (may be wrong — verify against CV):\n${JSON.stringify(baseline, null, 2)}`
    : "";

  return `You are a Recruitment & Talent Analyst extracting structured data from a bank employee CV.
As-of date for experience calculations: ${asOfLabel()}.

Return ONLY valid JSON (no markdown fences) with exactly these keys:
{
  "name": "Full person name (2-5 words, not job title or address)",
  "employer": "Current or most recent bank/company name only",
  "department": "One sheet department from the allowed list",
  "position": "Current or most recent job title",
  "years": "Total full-time professional years as X.X Years (exclude internships)",
  "training": "Professional certifications and bank courses only, semicolon-separated; or N/A"
}

Rules:
- employer MUST be a company/bank name — never a sentence, bullet, skill line, or job duty
- training: include ICDL, CPA, AML, ISO, Six Sigma, EBI, in-house bank courses; EXCLUDE degrees (Bachelor/MBA), internships, English/soft-skills-only lines
- Sum overlapping full-time roles; exclude internships from years
- If unknown, use "N/A" for that field (except name — infer from header or filename)
- Allowed departments: ${SHEET_DEPARTMENTS.join(", ")}
${hint}${base}

CV TEXT:
${cv}`;
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const candidate = fenced ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function str(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

function normalizeYears(raw: string, fallback: string): string {
  const n = Number(raw.replace(/[^\d.]/g, ""));
  if (Number.isFinite(n) && n >= 0 && n <= 45) return `${n.toFixed(1)} Years`;
  return /^\d+\.?\d*\s*years?$/i.test(fallback) ? fallback : fallback || "N/A";
}

function normalizeDepartment(raw: string, fallback: string): string {
  const d = raw.trim();
  if (SHEET_DEPARTMENTS.includes(d as (typeof SHEET_DEPARTMENTS)[number])) return d;
  const lower = d.toLowerCase();
  const hit = SHEET_DEPARTMENTS.find((dep) => dep.toLowerCase() === lower);
  if (hit) return hit;
  return fallback || "N/A";
}

function validEmployer(employer: string): boolean {
  if (!employer || employer === "N/A") return false;
  if (employer.length < 3 || employer.length > 80) return false;
  if (EMPLOYER_BAD.test(employer)) return false;
  if (employer.split(/\s+/).length > 10) return false;
  return true;
}

function validTraining(training: string): boolean {
  if (!training || /^n\/a$/i.test(training)) return false;
  if (/bachelor|master'?s|\bmba\b|internship|soft skills only/i.test(training) && !/certif|icdl|cpa|course/i.test(training)) {
    return false;
  }
  return training.length >= 4;
}

function mergeRow(baseline: ExtractionRow, llm: ExtractionRow, fileName?: string): ExtractionRow {
  let name = llm.name;
  if (!isLikelyPersonName(name)) name = baseline.name;
  name = cleanPersonName(name) || baseline.name;
  if (fileName && !isLikelyPersonName(name)) {
    const fromFile = nameFromFileName(fileName);
    if (fromFile) name = fromFile;
  }

  let employer = validEmployer(llm.employer) ? llm.employer : baseline.employer;
  if (!validEmployer(employer)) employer = baseline.employer;

  const position =
    llm.position && llm.position !== "N/A" && llm.position.length >= 4 && llm.position.length <= 100
      ? llm.position
      : baseline.position;

  const years = normalizeYears(llm.years, baseline.years);
  const department = normalizeDepartment(llm.department, baseline.department);
  const training = validTraining(llm.training) ? llm.training : baseline.training;

  return { name, employer, department, position, years, training };
}

function rowFromParsed(data: Record<string, unknown>, baseline: ExtractionRow): ExtractionRow {
  return {
    name: str(data.name) || baseline.name,
    employer: str(data.employer) || baseline.employer,
    department: str(data.department) || baseline.department,
    position: str(data.position) || baseline.position,
    years: str(data.years) || baseline.years,
    training: str(data.training) || baseline.training,
  };
}

export async function enhanceExtractionWithLlm(
  rawText: string,
  fileName: string | undefined,
  baseline: ExtractionRow,
): Promise<{ row: ExtractionRow; llmEnhanced: boolean; error?: string }> {
  if (!isOpenRouterEnabled()) {
    return { row: baseline, llmEnhanced: false };
  }

  try {
    const content = await openRouterChat({
      messages: [
        {
          role: "system",
          content:
            "You extract CV fields for a bank talent database. Respond with a single JSON object only. Be precise; never invent employers or certifications not supported by the CV.",
        },
        { role: "user", content: buildPrompt(rawText, fileName, baseline) },
      ],
    });

    const parsed = parseJsonObject(content);
    if (!parsed) {
      return { row: baseline, llmEnhanced: false, error: "LLM response was not valid JSON" };
    }

    const llmRow = rowFromParsed(parsed, baseline);
    const merged = mergeRow(baseline, llmRow, fileName);
    return { row: merged, llmEnhanced: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "OpenRouter request failed";
    return { row: baseline, llmEnhanced: false, error: message };
  }
}
