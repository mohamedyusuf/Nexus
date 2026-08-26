/**
 * Resilient 2000-CV batch processor — local Mac, full AI required.
 *
 * Usage:
 *   npm run batch:process -- 77 --limit=10
 *   npm run batch:process -- ~/cvs/batch-1 --resume --batch-size=100
 *   caffeinate -i npm run batch:process -- ~/cvs/batch-1 --resume
 */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "fs";
import path from "path";
import {
  analyzeCvFromText,
  analysisWithExtraction,
  employeeFieldsFromAnalysis,
  preferValidSheetName,
} from "../src/lib/cv-analysis";
import {
  isAiReviewEnabled,
  parserProvenanceFromMetadata,
  reviewAndFixExtraction,
  toExtractionAiReview,
} from "../src/lib/extraction-review";
import type { ExtractionAiReview } from "../src/lib/extraction-shared";
import { loadEnvLocal } from "../src/lib/load-env-local";
import { fileContentHash, reconcileBatch } from "../src/lib/nexus-batch";
import { duplicateAction, findBestDuplicate } from "../src/lib/nexus-duplicate";
import { candidateKeys } from "../src/lib/person-name";
import {
  appendAudit,
  findDuplicateEmployee,
  getNextProcessingBatch,
  isFileAiComplete,
  mergeEmployeeFromCv,
  registerFileHash,
  saveJob,
  uid,
  upsertEmployee,
} from "../src/lib/store";
import type { Employee, SourceAuditEntry, UploadJob } from "../src/lib/types";
import { extractTextFromPath } from "./lib/batch-extract-text";

loadEnvLocal();

const ROOT = path.resolve(import.meta.dirname, "..");
const REPORT_DIR = path.join(ROOT, "reports", "batch");
const PROGRESS_PATH = path.join(REPORT_DIR, "progress.jsonl");
const FAILED_PATH = path.join(REPORT_DIR, "failed.json");

type FailedEntry = {
  fileName: string;
  filePath: string;
  attempts: number;
  lastError: string;
  updatedAt: string;
};

type ProgressEntry = {
  fileName: string;
  status: "ok" | "skip_resume" | "duplicate" | "parse_error" | "ai_failed" | "hash_duplicate";
  timestamp: string;
  batchNumber?: number;
  candidateName?: string;
  validationStatus?: string;
  validationCodes?: string[];
  error?: string;
};

function argValue(flag: string): string | undefined {
  const eq = process.argv.find((a) => a.startsWith(`${flag}=`));
  if (eq) return eq.split("=").slice(1).join("=");
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1];
}

const folderArg = process.argv[2] ?? "77";
const FOLDER = path.isAbsolute(folderArg) ? folderArg : path.join(ROOT, folderArg);
const resume = process.argv.includes("--resume");
const limitArg = Number(argValue("--limit") ?? "0");
const batchSizeArg = Number(argValue("--batch-size") ?? "100");
const maxRetryPasses = Number(argValue("--retry-passes") ?? process.env.BATCH_RETRY_PASSES ?? "10");
const maxAttemptsPerFile = Number(argValue("--max-attempts") ?? process.env.BATCH_MAX_ATTEMPTS ?? "5");
const retryOnly = process.argv.includes("--retry-failed");

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ensureReportDir() {
  mkdirSync(REPORT_DIR, { recursive: true });
}

function appendProgress(entry: ProgressEntry) {
  ensureReportDir();
  appendFileSync(PROGRESS_PATH, `${JSON.stringify(entry)}\n`);
}

function loadFailed(): FailedEntry[] {
  if (!existsSync(FAILED_PATH)) return [];
  try {
    return JSON.parse(readFileSync(FAILED_PATH, "utf8")) as FailedEntry[];
  } catch {
    return [];
  }
}

function saveFailed(entries: FailedEntry[]) {
  ensureReportDir();
  writeFileSync(FAILED_PATH, JSON.stringify(entries, null, 2));
}

function upsertFailed(entry: FailedEntry) {
  const list = loadFailed().filter((e) => e.fileName !== entry.fileName);
  list.push(entry);
  saveFailed(list);
}

function removeFailed(fileName: string) {
  saveFailed(loadFailed().filter((e) => e.fileName !== fileName));
}

function listCvFiles(): string[] {
  return readdirSync(FOLDER)
    .filter((f) => /\.(pdf|docx?|txt)$/i.test(f) && !f.startsWith("."))
    .sort((a, b) => a.localeCompare(b))
    .map((f) => path.join(FOLDER, f));
}

async function reviewWithRetries(
  fileName: string,
  text: string,
  analysis: ReturnType<typeof analyzeCvFromText>,
): Promise<{
  analysis: ReturnType<typeof analyzeCvFromText>;
  extractionReview: ExtractionAiReview;
}> {
  let current = analysis;
  let lastError = "AI review did not complete";
  const delayMs = Number(process.env.OPENROUTER_REVIEW_DELAY_MS ?? "2500");

  for (let attempt = 1; attempt <= maxAttemptsPerFile; attempt++) {
    try {
      const reviewed = await reviewAndFixExtraction({
        fileName,
        cvText: text,
        row: current.extraction,
        extractionMetadata: current.extractionMetadata,
      });
      const extractionReview = toExtractionAiReview(
        reviewed.review,
        reviewed.fixes,
        reviewed.reviewPasses,
        parserProvenanceFromMetadata(current.extractionMetadata),
      );
      if (reviewed.fixes.length) {
        current = analysisWithExtraction(current, reviewed.row, text, fileName);
      }
      if (extractionReview.llmReviewed) {
        return { analysis: current, extractionReview };
      }
      lastError = reviewed.review.notes || "LLM review returned without completion";
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    if (attempt < maxAttemptsPerFile) {
      const backoff = Math.min(delayMs * attempt * 2, 60000);
      await sleep(backoff);
    }
  }

  throw new Error(lastError);
}

type ProcessResult = {
  status: ProgressEntry["status"];
  audit?: SourceAuditEntry;
  error?: string;
};

async function processFile(
  filePath: string,
  batchNumber: number,
  batchSeen: Map<string, string>,
): Promise<ProcessResult> {
  const fileName = path.basename(filePath);
  const buffer = readFileSync(filePath);
  const hash = fileContentHash(buffer);
  const hashDup = await registerFileHash(fileName, hash);

  if (resume && (await isFileAiComplete(fileName, hash))) {
    appendProgress({ fileName, status: "skip_resume", timestamp: new Date().toISOString(), batchNumber });
    console.log(`SKIP  ${fileName} — already AI-reviewed (--resume)`);
    return { status: "skip_resume" };
  }

  if (hashDup.duplicate) {
    const reason = `Exact duplicate file (SHA-256) of ${hashDup.priorFile ?? "prior upload"}`;
    appendProgress({
      fileName,
      status: "hash_duplicate",
      timestamp: new Date().toISOString(),
      batchNumber,
      error: reason,
    });
    console.log(`SKIP  ${fileName} — ${reason}`);
    return {
      status: "hash_duplicate",
      audit: {
        fileName,
        status: "duplicate",
        duplicateOf: hashDup.priorFile,
        processingBatch: batchNumber,
        notes: "Exact duplicate file (SHA-256)",
        fileHash: hash,
        reason,
      },
    };
  }

  const job: UploadJob = {
    id: uid("job"),
    fileName,
    status: "parsing",
    startedAt: new Date().toISOString(),
  };

  try {
    const text = await extractTextFromPath(filePath);
    if (!text.trim()) throw new Error("No extractable text (empty or image-only file)");

    if (!isAiReviewEnabled()) {
      throw new Error("OPENROUTER_API_KEY required — full AI review is mandatory for batch processing");
    }

    job.status = "analyzing";
    let analysis = analyzeCvFromText(text);

    job.status = "reviewing";
    const { analysis: reviewedAnalysis, extractionReview } = await reviewWithRetries(fileName, text, analysis);
    analysis = reviewedAnalysis;

    if (!extractionReview.llmReviewed) {
      throw new Error("AI review incomplete after retries");
    }

    const candidateName = preferValidSheetName(analysis.extraction, analysis.parsed, text, fileName);
    const existing = await findDuplicateEmployee(candidateName, analysis.parsed.email);
    const keys = candidateKeys(candidateName, analysis.parsed.email);
    const batchDup = keys.map((k) => batchSeen.get(k)).find(Boolean);

    job.aiReviewed = true;
    job.fixesApplied = extractionReview.fixesApplied;

    if (existing || batchDup) {
      const originalName = existing?.name || batchDup || candidateName;
      const dupMatch = existing
        ? findBestDuplicate(
            {
              name: candidateName,
              email: analysis.parsed.email,
              phone: analysis.parsed.phone,
              rawText: text,
              employer: analysis.extraction.employer,
              title: analysis.extraction.position,
            },
            [existing],
          )
        : undefined;
      const shouldMerge = existing && duplicateAction(dupMatch?.confidence ?? 0.92) === "merge";

      if (shouldMerge && existing) {
        const now = new Date().toISOString();
        const draft: Employee = {
          ...employeeFieldsFromAnalysis(analysis, text, fileName, uid("emp"), "upload"),
          extractionReview,
          extractionMetadata: analysis.extractionMetadata,
          createdAt: now,
          updatedAt: now,
        };
        const merged = mergeEmployeeFromCv(existing, draft);
        await upsertEmployee(merged);
        keys.forEach((k) => batchSeen.set(k, candidateName));
        job.status = "done";
        job.employeeId = merged.id;
        job.candidateName = merged.extraction.name;
        job.finishedAt = now;
        removeFailed(fileName);
        appendProgress({
          fileName,
          status: "duplicate",
          timestamp: now,
          batchNumber,
          candidateName: merged.extraction.name,
          validationStatus: extractionReview.validationStatus,
          validationCodes: extractionReview.validationCodes,
        });
        console.log(`MERGE ${fileName} → updated ${merged.extraction.name}`);
        await saveJob(job);
        return {
          status: "duplicate",
          audit: {
            fileName,
            status: "duplicate",
            candidateName: merged.extraction.name,
            duplicateOf: originalName,
            processingBatch: batchNumber,
            notes: "Updated Candidate",
            fileHash: hash,
          },
        };
      }

      job.status = "skipped";
      job.candidateName = candidateName;
      job.duplicateOf = originalName;
      job.error = `Duplicate of ${originalName}`;
      job.finishedAt = new Date().toISOString();
      appendProgress({
        fileName,
        status: "duplicate",
        timestamp: job.finishedAt,
        batchNumber,
        candidateName,
        error: job.error,
      });
      console.log(`SKIP  ${fileName} — duplicate of ${originalName}`);
      await saveJob(job);
      return {
        status: "duplicate",
        audit: {
          fileName,
          status: "duplicate",
          candidateName,
          duplicateOf: originalName,
          processingBatch: batchNumber,
          fileHash: hash,
          reason: job.error,
        },
      };
    }

    const now = new Date().toISOString();
    const employee: Employee = {
      ...employeeFieldsFromAnalysis(analysis, text, fileName, uid("emp"), "upload"),
      extractionReview,
      extractionMetadata: analysis.extractionMetadata,
      createdAt: now,
      updatedAt: now,
    };
    await upsertEmployee(employee);
    keys.forEach((k) => batchSeen.set(k, candidateName));
    job.status = "done";
    job.employeeId = employee.id;
    job.candidateName = candidateName;
    job.finishedAt = now;
    removeFailed(fileName);
    appendProgress({
      fileName,
      status: "ok",
      timestamp: now,
      batchNumber,
      candidateName,
      validationStatus: extractionReview.validationStatus,
      validationCodes: extractionReview.validationCodes,
    });
    console.log(`OK    ${fileName} → ${candidateName}`);
    await saveJob(job);
    return {
      status: "ok",
      audit: {
        fileName,
        status: "unique",
        candidateName,
        processingBatch: batchNumber,
        fileHash: hash,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isParse = /extractable text|unsupported file/i.test(message);
    job.status = "error";
    job.error = message;
    job.finishedAt = new Date().toISOString();
    await saveJob(job);

    if (!isParse) {
      const prior = loadFailed().find((e) => e.fileName === fileName);
      upsertFailed({
        fileName,
        filePath,
        attempts: (prior?.attempts ?? 0) + 1,
        lastError: message,
        updatedAt: new Date().toISOString(),
      });
    }

    appendProgress({
      fileName,
      status: isParse ? "parse_error" : "ai_failed",
      timestamp: new Date().toISOString(),
      batchNumber,
      error: message,
    });
    console.error(`${isParse ? "PARSE" : "FAIL"} ${fileName}: ${message}`);
    return {
      status: isParse ? "parse_error" : "ai_failed",
      audit: {
        fileName,
        status: "skipped",
        reason: message,
        processingBatch: batchNumber,
        fileHash: hash,
      },
      error: message,
    };
  }
}

async function runBatch(files: string[], label: string) {
  console.log(`\n=== ${label} (${files.length} file(s)) ===\n`);
  const batchSeen = new Map<string, string>();
  let batchNumber = await getNextProcessingBatch();
  let batchAudit: SourceAuditEntry[] = [];
  let filesInBatch = 0;

  for (let i = 0; i < files.length; i++) {
    const filePath = files[i];
    const result = await processFile(filePath, batchNumber, batchSeen);
    if (result.audit) {
      batchAudit.push(result.audit);
      filesInBatch += 1;
    }

    const delayMs = Number(process.env.OPENROUTER_REVIEW_DELAY_MS ?? "2500");
    if (result.status === "ok" || result.status === "duplicate") {
      await sleep(delayMs);
    }

    const atBatchBoundary = filesInBatch >= batchSizeArg && batchAudit.length > 0;
    const isLast = i === files.length - 1;
    if (atBatchBoundary || isLast) {
      await appendAudit(batchAudit);
      const reconciliation = reconcileBatch(batchNumber, batchAudit, batchAudit.length);
      ensureReportDir();
      writeFileSync(
        path.join(REPORT_DIR, `reconciliation-batch-${batchNumber}.json`),
        JSON.stringify(reconciliation, null, 2),
      );
      console.log(
        `\nBatch ${batchNumber} reconciled: received=${reconciliation.filesReceived} unique=${reconciliation.uniqueProcessed} dup=${reconciliation.duplicates} skipped=${reconciliation.skippedOrError} ok=${reconciliation.reconciled}\n`,
      );
      batchAudit = [];
      filesInBatch = 0;
      if (!isLast) {
        batchNumber = await getNextProcessingBatch();
      }
    }
  }
}

async function main() {
  ensureReportDir();

  if (!isAiReviewEnabled()) {
    console.error("Missing OPENROUTER_API_KEY — add it to .env.local");
    process.exit(1);
  }

  let files: string[];
  if (retryOnly) {
    files = loadFailed().map((e) => e.filePath);
    if (!files.length) {
      console.log("No failed files in reports/batch/failed.json");
      process.exit(0);
    }
  } else {
    files = listCvFiles();
    if (limitArg > 0) files = files.slice(0, limitArg);
  }

  if (!files.length) {
    console.error(`No CV files in ${FOLDER}`);
    process.exit(1);
  }

  console.log(`Nexus batch process — folder=${folderArg} files=${files.length} resume=${resume} batchSize=${batchSizeArg}`);
  console.log(`Progress: ${PROGRESS_PATH}`);
  console.log(`Failed queue: ${FAILED_PATH}\n`);

  await runBatch(files, retryOnly ? "Retry failed queue" : "Primary pass");

  for (let pass = 1; pass <= maxRetryPasses; pass++) {
    const failed = loadFailed();
    if (!failed.length) break;
    console.log(`\n--- Retry pass ${pass}/${maxRetryPasses} (${failed.length} failed) ---`);
    await sleep(Number(process.env.OPENROUTER_RETRY_PASS_DELAY_MS ?? "5000"));
    await runBatch(
      failed.map((e) => e.filePath),
      `Retry pass ${pass}`,
    );
  }

  const remaining = loadFailed();
  const summary = {
    completedAt: new Date().toISOString(),
    folder: folderArg,
    totalFiles: files.length,
    failedRemaining: remaining.length,
    failedFiles: remaining.map((e) => e.fileName),
  };
  writeFileSync(path.join(REPORT_DIR, "summary.json"), JSON.stringify(summary, null, 2));

  console.log(`\nDone — ${remaining.length} file(s) still in failed queue`);
  if (remaining.length) {
    console.log("Re-run with: npm run batch:process -- <folder> --retry-failed --resume");
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
