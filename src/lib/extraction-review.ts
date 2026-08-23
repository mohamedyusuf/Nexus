import type { ExtractionAiReview, ExtractionRow } from "./extraction-shared";
import { EXTRACTION_DEPARTMENTS, EXTRACTION_REFERENCE_DATE, EXTRACTION_REFERENCE_LABEL } from "./extraction-shared";
import { isLikelyPersonName } from "./person-name";

export type ExtractionReviewIssue = {
  field: keyof ExtractionRow | "general";
  severity: "high" | "medium" | "low";
  extracted: string;
  suggested: string;
  reason: string;
};

export type ExtractionReviewResult = {
  fileName: string;
  overallOk: boolean;
  confidence: number;
  issues: ExtractionReviewIssue[];
  notes: string;
  llmReviewed?: boolean;
  attempts?: number;
  modelUsed?: string;
  provider?: string;
};

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

const SYSTEM_PROMPT = `Role: You are a Specialized Recruitment and Talent Analyst for NEXUS TNA (banking HR).

Task: QA-review LOCAL extraction output against the CV text and propose corrections ONLY when the CV clearly supports them.

Reference date: ${EXTRACTION_REFERENCE_LABEL} (${EXTRACTION_REFERENCE_DATE}). Use this date for ALL "Years of Experience" calculations. Treat Present/Current/Ongoing as ending on this date.

Extraction columns (JSON field → sheet column):
1. name → Name: Candidate's full name. NOT job titles, skills, section headings, or banking phrases (e.g. "Lending Eligibility", "Proficient In CRM").
2. employer → Current/Most Recent Bank or Employer: Company from the most recent role by end date (prefer bank name when applicable).
3. department → Department: Map to Retail, Branches, SMEs, or logical categories — Finance, HR, Risk, Compliance, Marketing, Information Technology, Quality Assurance, Treasury, Research, Public Affairs, Credit. Use N/A only if truly unmappable.
4. position → Position: Most recent job title by end date. Exclude internships unless still current on the reference date.
5. years → Total Years of Professional Experience: Sum of full-time professional roles only. EXCLUDE university internships, summer internships, trainee/placement periods, and academic study. Sum non-overlapping employment intervals to the reference date. Format as "X.X Years".
6. training → Training Programs & Certifications: Professional certifications and accredited professional courses ONLY. EXCLUDE university degrees, faculty/college courses, internship trainings, and generic software skills (e.g. "Microsoft Office") unless explicitly listed as a named certification. Consolidate duplicate entries.

Business logic:
- Deduplication is handled upstream — do not flag duplicate files.
- Consolidation: if training is tied to a dated employer period in the CV, keep that association in wording; otherwise consolidate under the most recent professional context.

Severity guide:
- high: wrong person name, wrong most-recent employer/bank, years off by >0.5 vs CV dates, degrees/university courses in training, internships counted in years
- medium: department mis-map, wrong recent position, minor years drift, non-certification items in training
- low: formatting, duplicate cert entries, optional polish

Respond with JSON only (no markdown fences):
{
  "overallOk": boolean,
  "confidence": number,
  "issues": [
    {
      "field": "name|employer|department|position|years|training|general",
      "severity": "high|medium|low",
      "extracted": "current value",
      "suggested": "corrected value or N/A if none",
      "reason": "brief reason citing CV evidence"
    }
  ],
  "notes": "optional summary"
}`;

const CRITICAL_ACCURACY_FIELDS: (keyof ExtractionRow)[] = ["name", "position", "department", "training", "employer"];

const FOLLOWUP_PROMPT = `SECOND-PASS ACCURACY REVIEW — focus ONLY on fields that may still be wrong:
- name: person's full legal name from CV header/email (NOT "Mr Amr", skills, or section titles)
- position: most recent job title by end date on ${EXTRACTION_REFERENCE_LABEL}
- department: Retail, Branches, SMEs, or correct banking category (role/function)
- training: professional certifications ONLY — remove degrees, faculty courses, internship trainings, generic software skills

If a field is already correct, do not flag it. If still wrong, provide a concrete suggested correction from the CV.`;

const DEFAULT_MODEL = "qwen/qwen-2.5-7b-instruct";

const DEFAULT_MODEL_FALLBACKS = [
  "google/gemma-3-12b-it",
  "google/gemma-4-26b-a4b-it:free",
];

function openRouterSiteUrl(): string {
  if (process.env.OPENROUTER_SITE_URL) return process.env.OPENROUTER_SITE_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

function reviewConfig() {
  const onVercel = Boolean(process.env.VERCEL);
  return {
    apiKey: process.env.OPENROUTER_API_KEY ?? "",
    model: process.env.OPENROUTER_MODEL ?? process.env.PUTER_MODEL ?? DEFAULT_MODEL,
    fallbacks: (process.env.OPENROUTER_MODEL_FALLBACKS ?? "")
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean),
    reasoning: process.env.OPENROUTER_REASONING !== "false" && !onVercel,
    maxRetries: Math.max(
      1,
      Number(process.env.OPENROUTER_MAX_RETRIES ?? process.env.PUTER_MAX_RETRIES ?? (onVercel ? "2" : "3")),
    ),
    baseDelayMs: Math.max(
      500,
      Number(process.env.OPENROUTER_RETRY_DELAY_MS ?? process.env.PUTER_RETRY_DELAY_MS ?? (onVercel ? "1000" : "2000")),
    ),
    maxDelayMs: Math.max(
      2000,
      Number(process.env.OPENROUTER_RETRY_MAX_DELAY_MS ?? process.env.PUTER_RETRY_MAX_DELAY_MS ?? "20000"),
    ),
    maxPasses: Math.max(
      1,
      Number(process.env.OPENROUTER_ACCURACY_PASSES ?? process.env.PUTER_ACCURACY_PASSES ?? (onVercel ? "1" : "2")),
    ),
    passDelayMs: Math.max(0, Number(process.env.OPENROUTER_REVIEW_PASS_DELAY_MS ?? process.env.PUTER_REVIEW_PASS_DELAY_MS ?? "0")),
    siteUrl: openRouterSiteUrl(),
    appName: process.env.OPENROUTER_APP_NAME ?? "NEXUS TNA",
    fetchTimeoutMs: Math.max(5000, Number(process.env.OPENROUTER_FETCH_TIMEOUT_MS ?? (onVercel ? "45000" : "90000"))),
  };
}

function modelCandidates(preferred: string): string[] {
  const { fallbacks } = reviewConfig();
  const extras = fallbacks.length ? fallbacks : DEFAULT_MODEL_FALLBACKS;
  return [preferred, ...extras.filter((m) => m !== preferred)];
}

function trimCvExcerpt(text: string, max = 6000): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= max) return normalized;
  const head = normalized.slice(0, Math.floor(max * 0.55));
  const expIdx = normalized.search(/\b(work experience|professional experience|employment history)\b/i);
  const exp = expIdx >= 0 ? normalized.slice(expIdx, expIdx + Math.floor(max * 0.35)) : "";
  return `${head}\n\n[...]\n\n${exp}`.slice(0, max);
}

function heuristicIssues(fileName: string, row: ExtractionRow): ExtractionReviewIssue[] {
  const issues: ExtractionReviewIssue[] = [];
  if (!isLikelyPersonName(row.name)) {
    issues.push({
      field: "name",
      severity: "high",
      extracted: row.name,
      suggested: "",
      reason: "Extracted name looks like a skill phrase, section heading, or domain label — not a person name.",
    });
  }
  if (/^(unknown candidate|n\/a)$/i.test(row.name.trim())) {
    issues.push({
      field: "name",
      severity: "high",
      extracted: row.name,
      suggested: "",
      reason: "No reliable person name was extracted from the CV header or email.",
    });
  }
  if (/^(mr|mrs|ms|dr)\.?\s+\S+$/i.test(row.name.trim()) && row.name.trim().split(/\s+/).length <= 2) {
    issues.push({
      field: "name",
      severity: "high",
      extracted: row.name,
      suggested: "",
      reason: "Name appears incomplete (title + first name only) — full name required.",
    });
  }
  if (row.years === "0.0 Years" || row.years === "0 Years") {
    issues.push({
      field: "years",
      severity: "medium",
      extracted: row.years,
      suggested: "",
      reason: "Zero years may indicate missing date ranges in the experience section.",
    });
  }
  if (/fundamental of\b.*\bfaculty\b/i.test(row.training)) {
    issues.push({
      field: "training",
      severity: "medium",
      extracted: row.training,
      suggested: "",
      reason: "University/faculty coursework must not appear in Training Programs — certifications only.",
    });
  }
  if (/\b(bachelor|master|b\.?sc|m\.?sc|degree|faculty of|university course|graduated)\b/i.test(row.training)) {
    issues.push({
      field: "training",
      severity: "high",
      extracted: row.training,
      suggested: "",
      reason: "Degrees and university courses belong in Education, not Training Programs.",
    });
  }
  if (/\b(internship training|summer internship|trainee program|student internship)\b/i.test(row.training)) {
    issues.push({
      field: "training",
      severity: "high",
      extracted: row.training,
      suggested: "",
      reason: "Internship trainings must be excluded from professional certifications.",
    });
  }
  if (/\bmicrosoft office\b/i.test(row.training) && !/\b(certified|certification|icdl)\b/i.test(row.training)) {
    issues.push({
      field: "training",
      severity: "medium",
      extracted: row.training,
      suggested: "",
      reason: "Generic software skills are not professional certifications unless explicitly certified.",
    });
  }
  if (issues.length && fileName) {
    /* keep fileName in closure for future heuristics */
  }
  return issues;
}

function parseReviewJson(raw: string): Omit<ExtractionReviewResult, "fileName"> | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  try {
    const data = JSON.parse(cleaned) as Partial<ExtractionReviewResult>;
    return {
      overallOk: Boolean(data.overallOk),
      confidence: typeof data.confidence === "number" ? data.confidence : 0.5,
      issues: Array.isArray(data.issues) ? data.issues : [],
      notes: typeof data.notes === "string" ? data.notes : "",
    };
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      const data = JSON.parse(match[0]) as Partial<ExtractionReviewResult>;
      return {
        overallOk: Boolean(data.overallOk),
        confidence: typeof data.confidence === "number" ? data.confidence : 0.5,
        issues: Array.isArray(data.issues) ? data.issues : [],
        notes: typeof data.notes === "string" ? data.notes : "",
      };
    } catch {
      return null;
    }
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableMessage(message: string): boolean {
  return /rate[- ]?limit|429|temporarily unavailable|provider returned error|retry shortly|upstream|unavailable|timeout|overloaded|capacity|too many requests|network|econnreset|fetch failed/i.test(
    message,
  );
}

function isRetryableError(error: unknown): boolean {
  if (!(error instanceof Error)) return isRetryableMessage(String(error));
  if (/unauthorized|forbidden|invalid.*key|authentication|401|402/i.test(error.message)) return false;
  return isRetryableMessage(error.message);
}

function isErrorLikeContent(content: string): boolean {
  const trimmed = content.trim();
  if (!trimmed) return true;
  if (isRetryableMessage(trimmed)) return true;
  if (/^error[:\s]/i.test(trimmed)) return true;
  return false;
}

function backoffDelay(attempt: number, baseDelayMs: number, maxDelayMs: number): number {
  const exp = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
  const jitter = Math.floor(Math.random() * Math.min(1000, exp * 0.2));
  return exp + jitter;
}

function extractOpenRouterText(response: unknown): string {
  if (!response || typeof response !== "object") return "";
  const r = response as {
    choices?: Array<{
      message?: { content?: string | null; reasoning?: string | null };
      text?: string;
    }>;
    error?: { message?: string };
  };
  if (r.error?.message) throw new Error(r.error.message);
  const choice = r.choices?.[0];
  const content = choice?.message?.content?.trim();
  if (content) return content;
  const reasoning = choice?.message?.reasoning?.trim();
  if (reasoning) return reasoning;
  if (typeof choice?.text === "string") return choice.text;
  return "";
}

async function sendOpenRouterChat(model: string, userPrompt: string): Promise<string> {
  const { apiKey, reasoning, siteUrl, appName, fetchTimeoutMs } = reviewConfig();
  if (!apiKey) {
    const hint = process.env.VERCEL
      ? "Missing OPENROUTER_API_KEY — add it in Vercel → Project → Settings → Environment Variables"
      : "Missing OPENROUTER_API_KEY — add it to .env.local";
    throw new Error(hint);
  }

  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.2,
  };
  if (reasoning) {
    body.reasoning = { enabled: true };
  }

  const response = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": siteUrl,
      "X-Title": appName,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(fetchTimeoutMs),
  });

  const payload = (await response.json()) as unknown;
  if (!response.ok) {
    const message =
      (payload as { error?: { message?: string } })?.error?.message ??
      `OpenRouter HTTP ${response.status}`;
    throw new Error(message);
  }

  return extractOpenRouterText(payload);
}

async function chatWithModelFallback(
  preferred: string,
  userPrompt: string,
): Promise<{ content: string; model: string; attempts: number }> {
  const { maxRetries, baseDelayMs, maxDelayMs } = reviewConfig();
  const candidates = modelCandidates(preferred);
  let lastError: unknown;
  let attempts = 0;

  for (const model of candidates) {
    for (let retry = 0; retry < maxRetries; retry++) {
      attempts += 1;
      try {
        const content = await sendOpenRouterChat(model, userPrompt);
        if (isErrorLikeContent(content)) {
          throw new Error(content.slice(0, 240));
        }
        if (!parseReviewJson(content)) {
          throw new Error("LLM review returned non-JSON output");
        }
        return { content, model, attempts };
      } catch (error) {
        lastError = error;
        const retryable = isRetryableError(error);
        const lastModel = model === candidates[candidates.length - 1];
        const lastAttempt = retry >= maxRetries - 1;
        if (!retryable || (lastModel && lastAttempt)) {
          if (lastModel && lastAttempt) break;
          if (!retryable) break;
        }
        await sleep(backoffDelay(retry, baseDelayMs, maxDelayMs));
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error("OpenRouter chat failed after retries and model fallbacks.");
}

export function isRetryableReviewResult(result: ExtractionReviewResult): boolean {
  return !result.llmReviewed;
}

/** True when OpenRouter AI review is configured. */
export function isAiReviewEnabled(): boolean {
  if (process.env.OPENROUTER_ENABLED === "false" || process.env.PUTER_ENABLED === "false") return false;
  return Boolean(process.env.OPENROUTER_API_KEY);
}

export type AiReviewStatus = {
  enabled: boolean;
  provider: "openrouter";
  model: string;
  reason?: string;
  vercel: boolean;
};

/** Diagnostic status for UI and API — explains why AI review is off. */
export function getAiReviewStatus(): AiReviewStatus {
  const { model } = reviewConfig();
  const vercel = Boolean(process.env.VERCEL);
  if (process.env.OPENROUTER_ENABLED === "false" || process.env.PUTER_ENABLED === "false") {
    return {
      enabled: false,
      provider: "openrouter",
      model,
      vercel,
      reason: "AI review disabled (OPENROUTER_ENABLED=false)",
    };
  }
  if (!process.env.OPENROUTER_API_KEY) {
    return {
      enabled: false,
      provider: "openrouter",
      model,
      vercel,
      reason: vercel
        ? "OPENROUTER_API_KEY is not set in Vercel Environment Variables"
        : "OPENROUTER_API_KEY is not set — add it to .env.local",
    };
  }
  return { enabled: true, provider: "openrouter", model, vercel };
}

/** @deprecated Use isAiReviewEnabled */
export const isPuterReviewEnabled = isAiReviewEnabled;

/** Review local extraction output using OpenRouter. */
export async function reviewExtraction(input: {
  fileName: string;
  cvText: string;
  row: ExtractionRow;
  model?: string;
  pass?: number;
  previousFixes?: AppliedExtractionFix[];
}): Promise<ExtractionReviewResult> {
  const { model: defaultModel } = reviewConfig();
  const model = input.model ?? defaultModel;
  const localIssues = heuristicIssues(input.fileName, input.row);
  const pass = input.pass ?? 1;

  const rowJson = JSON.stringify(
    {
      name: input.row.name,
      employer: input.row.employer,
      department: input.row.department,
      position: input.row.position,
      years: input.row.years,
      training: input.row.training,
    },
    null,
    2,
  );

  const followUp =
    pass > 1
      ? `\n\n${FOLLOWUP_PROMPT}\n\nFixes already applied:\n${JSON.stringify(input.previousFixes ?? [], null, 2)}\n`
      : "";

  const userPrompt = `File: ${input.fileName}
Review pass: ${pass}
Reference date for experience: ${EXTRACTION_REFERENCE_LABEL}

CURRENT EXTRACTION (after ${pass > 1 ? "prior fixes" : "local parser"}):
${rowJson}
${followUp}
CV TEXT (excerpt):
${trimCvExcerpt(input.cvText)}

Review every column against the talent-analyst rules. Propose fixes where the CV supports a correction. Return JSON only.`;

  let content = "";
  let modelUsed = model;
  let attempts = 0;
  try {
    const chat = await chatWithModelFallback(model, userPrompt);
    content = chat.content;
    modelUsed = chat.model;
    attempts = chat.attempts;
  } catch (error) {
    const raw = error instanceof Error ? error.message : "OpenRouter request failed";
    const reason = /401|invalid.*key|authentication/i.test(raw)
      ? "OpenRouter API key invalid — check OPENROUTER_API_KEY in .env.local"
      : raw;
    return {
      fileName: input.fileName,
      overallOk: localIssues.length === 0,
      confidence: 0.2,
      issues: [
        ...localIssues,
        {
          field: "general",
          severity: "low",
          extracted: "",
          suggested: "",
          reason,
        },
      ],
      notes: `model=${model}`,
      llmReviewed: false,
      attempts,
      modelUsed,
      provider: "openrouter",
    };
  }

  const parsed = parseReviewJson(content);
  if (!parsed) {
    return {
      fileName: input.fileName,
      overallOk: localIssues.length === 0,
      confidence: 0.3,
      issues: [
        ...localIssues,
        {
          field: "general",
          severity: "low",
          extracted: "",
          suggested: "",
          reason: "LLM review returned non-JSON output; only local heuristics applied.",
        },
      ],
      notes: content.slice(0, 400),
      llmReviewed: false,
      attempts,
      modelUsed,
      provider: "openrouter",
    };
  }

  const mergedIssues = [...localIssues];
  for (const issue of parsed.issues) {
    const dup = mergedIssues.some(
      (x) => x.field === issue.field && x.extracted === issue.extracted && x.reason === issue.reason,
    );
    if (!dup) mergedIssues.push(issue);
  }

  return {
    fileName: input.fileName,
    overallOk: parsed.overallOk && mergedIssues.filter((i) => i.severity === "high").length === 0,
    confidence: parsed.confidence,
    issues: mergedIssues,
    notes: parsed.notes ? `${parsed.notes} (model: ${modelUsed})` : `model: ${modelUsed}`,
    llmReviewed: true,
    attempts,
    modelUsed,
    provider: "openrouter",
  };
}

/** @deprecated alias */
export const reviewExtractionWithOpenRouter = reviewExtraction;

const EXTRACTION_DEPARTMENT_SET = new Set<string>(EXTRACTION_DEPARTMENTS);

export type AppliedExtractionFix = {
  field: keyof ExtractionRow;
  from: string;
  to: string;
  severity: ExtractionReviewIssue["severity"];
  reason: string;
};

function normalizeYearsValue(value: string): string | null {
  const n = parseFloat(value.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(n) || n < 0 || n > 60) return null;
  return `${n.toFixed(1)} Years`;
}

function normalizeSuggestedValue(field: keyof ExtractionRow, suggested: string): string | null {
  const trimmed = suggested.trim();
  if (!trimmed || /^unknown$/i.test(trimmed)) return null;

  if (field === "training") {
    if (/^none$/i.test(trimmed)) return "N/A";
    return trimmed.length >= 3 ? trimmed : null;
  }

  if (field === "years") return normalizeYearsValue(trimmed);

  if (field === "name") return isLikelyPersonName(trimmed) ? trimmed : null;

  if (field === "department") {
    return EXTRACTION_DEPARTMENT_SET.has(trimmed) ? trimmed : null;
  }

  if (/^n\/a$/i.test(trimmed)) return field === "employer" || field === "position" ? "N/A" : null;

  return trimmed.length >= 2 && trimmed.length <= 240 ? trimmed : null;
}

function shouldAutoFix(issue: ExtractionReviewIssue): boolean {
  if (issue.field === "general") return false;
  if (issue.severity === "high") return true;
  if (issue.severity === "medium") {
    return ["name", "years", "employer", "position", "department", "training"].includes(issue.field);
  }
  if (issue.severity === "low" && issue.field === "training") return true;
  return false;
}

/** Apply AI review suggestions to an extraction row (high + selected medium issues). */
export function applyReviewFixes(
  row: ExtractionRow,
  review: ExtractionReviewResult,
): { row: ExtractionRow; fixes: AppliedExtractionFix[] } {
  const next: ExtractionRow = { ...row };
  const fixes: AppliedExtractionFix[] = [];

  for (const issue of review.issues) {
    if (!shouldAutoFix(issue)) continue;
    if (issue.field === "general") continue;

    const field = issue.field;
    const normalized = normalizeSuggestedValue(field, issue.suggested);
    if (!normalized) continue;

    const current = next[field].trim();
    if (current.toLowerCase() === normalized.toLowerCase()) continue;

    fixes.push({
      field,
      from: next[field],
      to: normalized,
      severity: issue.severity,
      reason: issue.reason,
    });
    next[field] = normalized;
  }

  return { row: next, fixes };
}

function trainingStillInvalid(training: string): boolean {
  if (!training || /^n\/a$/i.test(training.trim())) return false;
  if (/\b(bachelor|master|b\.?sc|m\.?sc|degree|faculty of|university course|graduated)\b/i.test(training)) return true;
  if (/\b(internship training|summer internship|trainee program)\b/i.test(training)) return true;
  if (/\bmicrosoft office\b/i.test(training) && !/\b(certified|certification|icdl)\b/i.test(training)) return true;
  return false;
}

/** True when name, position, department, employer, or training likely still need correction. */
export function needsAccuracyReReview(
  row: ExtractionRow,
  review: ExtractionReviewResult,
  appliedFixes: AppliedExtractionFix[],
): boolean {
  if (!review.llmReviewed) return false;

  if (!isLikelyPersonName(row.name)) return true;
  if (/^(unknown candidate|n\/a)$/i.test(row.name.trim())) return true;
  if (/^(mr|mrs|ms|dr)\.?\s+\S+$/i.test(row.name.trim()) && row.name.trim().split(/\s+/).length <= 2) return true;

  if (trainingStillInvalid(row.training)) return true;

  if (!row.position.trim() || /^n\/a$/i.test(row.position.trim())) return true;

  const fixedFields = new Set(appliedFixes.map((f) => f.field));

  const criticalIssues = review.issues.filter(
    (issue) =>
      issue.field !== "general" &&
      CRITICAL_ACCURACY_FIELDS.includes(issue.field as keyof ExtractionRow) &&
      (issue.severity === "high" || issue.severity === "medium"),
  );

  for (const issue of criticalIssues) {
    const field = issue.field as keyof ExtractionRow;
    if (fixedFields.has(field)) continue;
    if (issue.suggested?.trim()) return true;
    if (issue.severity === "high") return true;
  }

  if (!review.overallOk && criticalIssues.length > 0) return true;

  return false;
}

/** Review extraction with OpenRouter AI and apply supported corrections. */
export async function reviewAndFixExtraction(input: {
  fileName: string;
  cvText: string;
  row: ExtractionRow;
  model?: string;
}): Promise<{
  row: ExtractionRow;
  review: ExtractionReviewResult;
  fixes: AppliedExtractionFix[];
  reviewPasses: number;
}> {
  const { maxPasses, passDelayMs } = reviewConfig();
  let row = { ...input.row };
  const allFixes: AppliedExtractionFix[] = [];
  let lastReview: ExtractionReviewResult | null = null;
  let pass = 0;

  while (pass < maxPasses) {
    pass += 1;
    const review = await reviewExtraction({
      ...input,
      row,
      pass,
      previousFixes: allFixes,
    });
    const applied = applyReviewFixes(row, review);
    row = applied.row;
    allFixes.push(...applied.fixes);
    lastReview = {
      ...review,
      notes: `[pass ${pass}/${maxPasses}] ${review.notes}`,
    };

    if (pass >= maxPasses || !needsAccuracyReReview(row, review, allFixes)) break;
    if (passDelayMs > 0) await sleep(passDelayMs);
  }

  return {
    row,
    review: lastReview!,
    fixes: allFixes,
    reviewPasses: pass,
  };
}

export function toExtractionAiReview(
  review: ExtractionReviewResult,
  fixes: AppliedExtractionFix[],
  reviewPasses = 1,
): ExtractionAiReview {
  return {
    llmReviewed: Boolean(review.llmReviewed),
    fixesApplied: fixes.length,
    reviewPasses,
    fixes: fixes.map((fix) => ({
      field: fix.field,
      from: fix.from,
      to: fix.to,
      severity: fix.severity,
      reason: fix.reason,
    })),
    issues: review.issues.map((issue) => ({
      field: issue.field,
      severity: issue.severity,
      extracted: issue.extracted,
      suggested: issue.suggested,
      reason: issue.reason,
    })),
    notes: review.notes,
    modelUsed: review.modelUsed,
  };
}

/** Persist a failed review attempt so the UI shows the error instead of "Not reviewed". */
export function failedExtractionAiReview(error: unknown): ExtractionAiReview {
  const message = error instanceof Error ? error.message : String(error);
  return {
    llmReviewed: false,
    fixesApplied: 0,
    reviewPasses: 0,
    fixes: [],
    issues: [{ field: "general", severity: "high", extracted: "", suggested: "", reason: message }],
    notes: message,
  };
}
