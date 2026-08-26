/**
 * Batch upload CVs from a folder through extract → AI review → store pipeline.
 * Usage: npx tsx scripts/upload-folder.ts 81/81 [--skip-review] [--limit N]
 */
import { readFileSync, readdirSync, unlinkSync, writeFileSync as writeTmp } from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { tmpdir } from "os";
import {
  analyzeCvFromText,
  analysisWithExtraction,
  preferValidSheetName,
  employeeFieldsFromAnalysis,
} from "../src/lib/cv-analysis";
import { extractTextFromPath } from "../src/lib/cv-file-extract";
import { isAiReviewEnabled, reviewAndFixExtraction, toExtractionAiReview, parserProvenanceFromMetadata } from "../src/lib/extraction-review";
import type { ExtractionAiReview } from "../src/lib/extraction-shared";
import { loadEnvLocal } from "../src/lib/load-env-local";
import { candidateKeys } from "../src/lib/person-name";
import { appendAudit, findDuplicateEmployee, saveJob, uid, upsertEmployees } from "../src/lib/store";
import type { Employee, SourceAuditEntry, UploadJob } from "../src/lib/types";

loadEnvLocal();

const ROOT = path.resolve(import.meta.dirname, "..");
const folderArg = process.argv[2] ?? "81/81";
const FOLDER = path.isAbsolute(folderArg) ? folderArg : path.join(ROOT, folderArg);
const skipReview = process.argv.includes("--skip-review");
const limitArg = Number(process.argv.find((a) => a.startsWith("--limit="))?.split("=")[1] ?? "0");

async function extractTextFromPath(filePath: string): Promise<string> {
  const buffer = readFileSync(filePath);
  const name = path.basename(filePath).toLowerCase();
  if (name.endsWith(".txt")) return buffer.toString("utf8");
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ buffer })).value;
  }
  if (name.endsWith(".doc")) {
    const tmp = path.join(tmpdir(), `nexus-upload-${Date.now()}.doc`);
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

async function main() {
  const files = readdirSync(FOLDER)
    .filter((f) => /\.(pdf|docx?|txt)$/i.test(f) && !f.startsWith("."))
    .sort((a, b) => a.localeCompare(b));
  const slice = limitArg > 0 ? files.slice(0, limitArg) : files;

  if (!slice.length) {
    console.error(`No CV files in ${FOLDER}`);
    process.exit(1);
  }

  console.log(`Upload folder — ${slice.length} file(s) from ${folderArg}`);
  console.log(`AI review: ${!skipReview && isAiReviewEnabled() ? "on (OpenRouter)" : "off"}\n`);

  const created: Employee[] = [];
  const audit: SourceAuditEntry[] = [];
  const batchSeen = new Map<string, string>();
  let uploaded = 0;
  let skipped = 0;
  let errors = 0;

  for (const file of slice) {
    const filePath = path.join(FOLDER, file);
    const job: UploadJob = {
      id: uid("job"),
      fileName: file,
      status: "parsing",
      startedAt: new Date().toISOString(),
    };

    try {
      const text = await extractTextFromPath(filePath);
      if (!text.trim()) throw new Error("No extractable text");

      job.status = "analyzing";
      let analysis = analyzeCvFromText(text);
      let extractionReview: ExtractionAiReview | undefined;

      if (!skipReview && isAiReviewEnabled()) {
        job.status = "reviewing";
        const reviewed = await reviewAndFixExtraction({
          fileName: file,
          cvText: text,
          row: analysis.extraction,
          extractionMetadata: analysis.extractionMetadata,
        });
        extractionReview = toExtractionAiReview(
          reviewed.review,
          reviewed.fixes,
          reviewed.reviewPasses,
          parserProvenanceFromMetadata(analysis.extractionMetadata),
        );
        if (reviewed.fixes.length) {
          analysis = analysisWithExtraction(analysis, reviewed.row, text, file);
        }
        job.aiReviewed = extractionReview.llmReviewed;
        job.fixesApplied = extractionReview.fixesApplied;
      }

      const candidateName = preferValidSheetName(analysis.extraction, analysis.parsed, text, file);
      const existing = await findDuplicateEmployee(candidateName, analysis.parsed.email);
      const keys = candidateKeys(candidateName, analysis.parsed.email);
      const batchDup = keys.map((k) => batchSeen.get(k)).find(Boolean);

      if (existing || batchDup) {
        const original = existing?.name || batchDup || candidateName;
        job.status = "skipped";
        job.candidateName = candidateName;
        job.duplicateOf = original;
        job.error = `Duplicate of ${original}`;
        skipped += 1;
        audit.push({ fileName: file, status: "duplicate", candidateName, duplicateOf: original, reason: job.error });
        console.log(`SKIP  ${file} — duplicate of ${original}`);
      } else {
        const now = new Date().toISOString();
        const employee: Employee = {
          ...employeeFieldsFromAnalysis(analysis, text, file, uid("emp"), "upload"),
          extractionReview,
          createdAt: now,
          updatedAt: now,
        };
        created.push(employee);
        keys.forEach((k) => batchSeen.set(k, candidateName));
        job.status = "done";
        job.employeeId = employee.id;
        job.candidateName = candidateName;
        job.finishedAt = now;
        uploaded += 1;
        audit.push({ fileName: file, status: "unique", candidateName });
        console.log(`OK    ${file} → ${candidateName} (${analysis.extraction.position} @ ${analysis.extraction.employer})`);
      }
    } catch (error) {
      errors += 1;
      job.status = "error";
      job.error = error instanceof Error ? error.message : "Failed";
      job.finishedAt = new Date().toISOString();
      audit.push({ fileName: file, status: "skipped", reason: job.error });
      console.error(`ERR   ${file}: ${job.error}`);
    }

    job.finishedAt = job.finishedAt ?? new Date().toISOString();
    await saveJob(job);
  }

  await upsertEmployees(created);
  await appendAudit(audit);

  console.log(`\nDone — uploaded ${uploaded}, skipped ${skipped}, errors ${errors}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
