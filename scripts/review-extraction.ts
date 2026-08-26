/**
 * Nexus v3 OpenRouter QA review for CV extraction rows.
 *
 * Usage:
 *   Set OPENROUTER_API_KEY in .env.local
 *   npm run review:extraction
 *   npm run review:extraction -- --folder 77 --limit 5
 *   npm run review:extraction -- --file "Amr alex.pdf"
 *   npm run review:extraction -- --retry-pass 2
 *   npm run review:extraction -- --apply   # print before/after fixes
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { tmpdir } from "os";
import { unlinkSync, writeFileSync as writeTmp } from "fs";
import { loadEnvLocal } from "../src/lib/load-env-local";
import { analyzeCvFromText } from "../src/lib/cv-analysis";
import {
  applyReviewFixes,
  isAiReviewEnabled,
  reviewAndFixExtraction,
  reviewExtraction,
  isRetryableReviewResult,
  type ExtractionReviewResult,
} from "../src/lib/extraction-review";
import { getExtractionRunDate } from "../src/lib/nexus-extraction-spec";

const ROOT = path.resolve(import.meta.dirname, "..");

loadEnvLocal(ROOT);

function argValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1];
}

const folderArg = argValue("--folder") ?? "77";
const limitArg = Number(argValue("--limit") ?? "0");
const fileArg = argValue("--file");
const outArg = argValue("--output") ?? path.join(ROOT, "reports", "extraction-review.json");
const retryPassArg = Number(argValue("--retry-pass") ?? process.env.OPENROUTER_RETRY_PASS ?? "1");
const applyFixes = process.argv.includes("--apply");

async function extractTextFromPath(filePath: string): Promise<string> {
  const buffer = readFileSync(filePath);
  const name = path.basename(filePath).toLowerCase();

  if (name.endsWith(".txt")) return buffer.toString("utf8");
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ buffer })).value;
  }
  if (name.endsWith(".doc")) {
    const tmp = path.join(tmpdir(), `nexus-review-${Date.now()}.doc`);
    writeTmp(tmp, buffer);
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
    return "";
  }
  if (name.endsWith(".pdf")) {
    const { extractText } = await import("unpdf");
    const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
    return text;
  }
  return "";
}

function listCvFiles(folder: string, single?: string): string[] {
  const dir = path.join(ROOT, folder);
  if (single) {
    if (single.includes("/") || single.includes("\\")) {
      return [path.resolve(ROOT, single)];
    }
    return [path.join(dir, single)];
  }
  return readdirSync(dir)
    .filter((f) => /\.(pdf|docx?|txt)$/i.test(f) && !f.startsWith("."))
    .sort((a, b) => a.localeCompare(b))
    .map((f) => path.join(dir, f));
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type ReviewJob = {
  fileName: string;
  filePath: string;
  text: string;
  extraction: ReturnType<typeof analyzeCvFromText>["extraction"];
};

async function main() {
  if (!isAiReviewEnabled()) {
    console.error("Missing OPENROUTER_API_KEY — add it to .env.local (or Vercel env vars).");
    process.exit(1);
  }

  const runDate = getExtractionRunDate();
  const files = listCvFiles(folderArg, fileArg);
  const slice = limitArg > 0 ? files.slice(0, limitArg) : files;
  if (!slice.length) {
    console.error("No CV files found.");
    process.exit(1);
  }

  console.log(
    `Nexus v3 extraction review — ${slice.length} file(s), runDate=${runDate.label}, model=${process.env.OPENROUTER_MODEL ?? "qwen/qwen-2.5-7b-instruct"}, retryPass=${retryPassArg}\n`,
  );

  const jobs: ReviewJob[] = [];
  const results = new Map<string, ExtractionReviewResult>();
  const fixedRows = new Map<string, ReturnType<typeof applyReviewFixes>>();
  let failed = 0;

  for (const filePath of slice) {
    const fileName = path.basename(filePath);
    try {
      const text = await extractTextFromPath(filePath);
      if (!text.trim()) {
        console.log(`Skip ${fileName} (no text)`);
        continue;
      }
      jobs.push({ fileName, filePath, text, extraction: analyzeCvFromText(text).extraction });
    } catch (error) {
      failed += 1;
      console.error(`Load failed ${fileName}:`, error instanceof Error ? error.message : error);
    }
  }

  async function runPass(label: string, pending: ReviewJob[]) {
    if (!pending.length) return;
    console.log(`\n--- ${label} (${pending.length} file(s)) ---\n`);
    for (const job of pending) {
      process.stdout.write(`Reviewing ${job.fileName}... `);
      try {
        if (applyFixes) {
          const bundle = await reviewAndFixExtraction({
            fileName: job.fileName,
            cvText: job.text,
            row: job.extraction,
          });
          results.set(job.fileName, bundle.review);
          fixedRows.set(job.fileName, { row: bundle.row, fixes: bundle.fixes });
          const high = bundle.review.issues.filter((i) => i.severity === "high").length;
          const tag = bundle.review.llmReviewed ? "LLM" : "local-only";
          const status = bundle.review.validationStatus ?? "?";
          console.log(
            bundle.review.overallOk
              ? `OK [${status}] (${tag}, ${bundle.fixes.length} fix(es))`
              : `${high} high / ${bundle.review.issues.length} issue(s) [${status}] (${tag})`,
          );
        } else {
          const review = await reviewExtraction({
            fileName: job.fileName,
            cvText: job.text,
            row: job.extraction,
          });
          results.set(job.fileName, review);
          const high = review.issues.filter((i) => i.severity === "high").length;
          const tag = review.llmReviewed ? "LLM" : "local-only";
          const status = review.validationStatus ?? "?";
          console.log(
            review.overallOk
              ? `OK [${status}] (${tag})`
              : `${high} high / ${review.issues.length} issue(s) [${status}] (${tag})`,
          );
        }
        await sleep(Number(process.env.OPENROUTER_REVIEW_DELAY_MS ?? "1500"));
      } catch (error) {
        failed += 1;
        console.log("error");
        console.error(error instanceof Error ? error.message : error);
      }
    }
  }

  await runPass("Pass 1", jobs);

  for (let pass = 2; pass <= retryPassArg + 1; pass++) {
    const retryJobs = jobs.filter((job) => {
      const result = results.get(job.fileName);
      return result ? isRetryableReviewResult(result) : false;
    });
    if (!retryJobs.length) break;
    await sleep(Number(process.env.OPENROUTER_RETRY_PASS_DELAY_MS ?? "5000"));
    await runPass(`Retry pass ${pass - 1}`, retryJobs);
  }

  const resultList = [...results.values()];
  const llmReviewed = resultList.filter((r) => r.llmReviewed).length;
  const retryableLeft = resultList.filter((r) => isRetryableReviewResult(r)).length;

  mkdirSync(path.dirname(outArg), { recursive: true });
  const payload = {
    specVersion: "nexus-v3",
    reviewedAt: new Date().toISOString(),
    runDate: runDate.iso,
    provider: "openrouter",
    model: process.env.OPENROUTER_MODEL ?? "qwen/qwen-2.5-7b-instruct",
    folder: folderArg,
    total: resultList.length,
    failed,
    llmReviewed,
    retryableLeft,
    withIssues: resultList.filter((r) => r.issues.length > 0).length,
    validationSummary: {
      pass: resultList.filter((r) => r.validationStatus === "PASS").length,
      review: resultList.filter((r) => r.validationStatus === "REVIEW").length,
      fail: resultList.filter((r) => r.validationStatus === "FAIL").length,
    },
    results: resultList.map((r) => ({
      ...r,
      codes: [...new Set(r.issues.map((i) => i.code).filter(Boolean))],
      applied: applyFixes ? fixedRows.get(r.fileName) : undefined,
    })),
  };
  writeFileSync(outArg, JSON.stringify(payload, null, 2));

  console.log(`\nReport: ${outArg}`);
  console.log(
    `Reviewed: ${resultList.length}, LLM OK: ${llmReviewed}, PASS/REVIEW/FAIL: ${payload.validationSummary.pass}/${payload.validationSummary.review}/${payload.validationSummary.fail}, API errors: ${failed}`,
  );

  const flagged = resultList.filter((r) => r.issues.some((i) => i.severity === "high"));
  if (flagged.length) {
    console.log("\nHigh-severity flags:");
    for (const row of flagged) {
      console.log(`\n  ${row.fileName} [${row.validationStatus}]`);
      for (const issue of row.issues.filter((i) => i.severity === "high")) {
        const code = issue.code ? `${issue.code} ` : "";
        console.log(`    [${issue.field}] ${code}${issue.extracted} → ${issue.suggested || "?"} — ${issue.reason}`);
      }
    }
  }

  if (applyFixes && fixedRows.size) {
    console.log("\nApplied fixes sample:");
    for (const [fileName, bundle] of fixedRows) {
      if (!bundle.fixes.length) continue;
      console.log(`\n  ${fileName}`);
      for (const fix of bundle.fixes) {
        console.log(`    ${fix.field}: "${fix.from}" → "${fix.to}"`);
      }
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
