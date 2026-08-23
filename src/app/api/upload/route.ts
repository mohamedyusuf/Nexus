import { NextResponse } from "next/server";
import { analyzeCvFromText, analysisWithExtraction, employeeFieldsFromAnalysis, preferValidSheetName } from "@/lib/cv-analysis";
import { candidateKeys } from "@/lib/person-name";
import { extractTextFromFile } from "@/lib/cv-file-extract";
import { isAiReviewEnabled, getAiReviewStatus, reviewAndFixExtraction, toExtractionAiReview, failedExtractionAiReview } from "@/lib/extraction-review";
import { loadEnvLocal } from "@/lib/load-env-local";
import type { ExtractionAiReview } from "@/lib/extraction-shared";
import {
  appendAudit,
  findDuplicateEmployee,
  listEmployees,
  saveJob,
  uid,
  upsertEmployees,
} from "@/lib/store";
import { persistenceMode } from "@/lib/persistence";
import { buildStrategy } from "@/lib/strategy";
import {
  formatBytes,
  totalFileBytes,
  uploadLimits,
} from "@/lib/upload-limits";
import type { Employee, SourceAuditEntry, UploadJob } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

loadEnvLocal();

export async function GET() {
  const limits = uploadLimits();
  return NextResponse.json(
    {
      batchSize: limits.maxBatch,
      maxBatch: limits.maxBatch,
      maxPayloadBytes: limits.maxPayloadBytes,
      maxFileBytes: limits.maxSingleFileBytes,
      serverless: limits.serverless,
      persistence: persistenceMode(),
      aiReview: getAiReviewStatus(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const finalize = url.searchParams.get("finalize") === "1";
  const form = await request.formData();
  const files = form.getAll("files").filter((f): f is File => f instanceof File);

  const limits = uploadLimits();

  if (!files.length && !finalize) {
    return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
  }
  if (files.length > limits.maxBatch) {
    return NextResponse.json(
      {
        error: limits.serverless
          ? `Upload at most ${limits.maxBatch} file(s) per request on Vercel (4.5 MB limit).`
          : `Upload at most ${limits.maxBatch} file(s) per request.`,
      },
      { status: 413 },
    );
  }

  const payloadBytes = totalFileBytes(files);
  if (payloadBytes > limits.maxPayloadBytes) {
    return NextResponse.json(
      {
        error: limits.serverless
          ? `Request too large (${formatBytes(payloadBytes)}). Vercel limit is ${formatBytes(limits.maxPayloadBytes)} — upload one CV at a time.`
          : `Request too large (${formatBytes(payloadBytes)}). Max ${formatBytes(limits.maxPayloadBytes)} per request.`,
      },
      { status: 413 },
    );
  }

  for (const file of files) {
    if (file.size > limits.maxSingleFileBytes) {
      return NextResponse.json(
        {
          error: limits.serverless
            ? `${file.name} is ${formatBytes(file.size)} — max ${formatBytes(limits.maxSingleFileBytes)} per file on Vercel.`
            : `${file.name} is ${formatBytes(file.size)} — max ${formatBytes(limits.maxSingleFileBytes)} per file.`,
        },
        { status: 413 },
      );
    }
  }

  const results: UploadJob[] = [];
  const created: Employee[] = [];
  const audit: SourceAuditEntry[] = [];
  const reviews: Array<{ fileName: string; aiReview: ExtractionAiReview }> = [];
  const batchSeen = new Map<string, string>();

  for (const file of files) {
    const fileName = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const job: UploadJob = {
      id: uid("job"),
      fileName,
      status: "parsing",
      startedAt: new Date().toISOString(),
    };

    try {
      const text = await extractTextFromFile(file);
      if (!text.trim()) {
        throw new Error("No extractable text (empty or image-only file)");
      }
      job.status = "analyzing";
      let analysis = analyzeCvFromText(text);
      let aiReviewed = false;
      let fixesApplied = 0;
      let extractionReview: ExtractionAiReview | undefined;

      if (isAiReviewEnabled()) {
        job.status = "reviewing";
        try {
          const reviewed = await reviewAndFixExtraction({
            fileName,
            cvText: text,
            row: analysis.extraction,
          });
          extractionReview = toExtractionAiReview(reviewed.review, reviewed.fixes, reviewed.reviewPasses);
          aiReviewed = extractionReview.llmReviewed;
          fixesApplied = extractionReview.fixesApplied;
          reviews.push({ fileName, aiReview: extractionReview });
          if (reviewed.fixes.length) {
            analysis = analysisWithExtraction(analysis, reviewed.row, text, fileName);
          }
        } catch (error) {
          console.warn(`[upload] AI review failed for ${fileName}:`, error);
          extractionReview = failedExtractionAiReview(error);
          reviews.push({ fileName, aiReview: extractionReview });
        }
      }

      const parsed = analysis.parsed;
      const candidateName = preferValidSheetName(analysis.extraction, parsed, text, fileName);
      const existing = await findDuplicateEmployee(candidateName, parsed.email);
      const keys = candidateKeys(candidateName, parsed.email);
      const batchDupName = keys.map((key) => batchSeen.get(key)).find(Boolean);

      if (existing || batchDupName) {
        const original = existing?.extraction?.name || existing?.name || batchDupName || candidateName;
        job.status = "skipped";
        job.candidateName = candidateName;
        job.duplicateOf = original;
        job.error = `Duplicate of ${original}`;
        job.aiReviewed = aiReviewed;
        job.fixesApplied = fixesApplied;
        job.finishedAt = new Date().toISOString();
        audit.push({
          fileName,
          status: "duplicate",
          candidateName,
          duplicateOf: original,
          reason: `Duplicate of ${original}`,
        });
      } else {
        const now = new Date().toISOString();
        const employee: Employee = {
          ...employeeFieldsFromAnalysis(analysis, text, file.name, uid("emp"), "upload"),
          extractionReview,
          createdAt: now,
          updatedAt: now,
        };
        created.push(employee);
        keys.forEach((key) => batchSeen.set(key, candidateName));
        job.status = "done";
        job.employeeId = employee.id;
        job.candidateName = candidateName;
        job.aiReviewed = aiReviewed;
        job.fixesApplied = fixesApplied;
        job.finishedAt = now;
        audit.push({
          fileName,
          status: "unique",
          candidateName,
        });
      }
    } catch (error) {
      job.status = "error";
      job.error = error instanceof Error ? error.message : "Failed to analyse CV";
      job.finishedAt = new Date().toISOString();
      audit.push({
        fileName,
        status: "skipped",
        reason: job.error,
      });
    }

    await saveJob(job);
    results.push(job);
  }

  await upsertEmployees(created);
  await appendAudit(audit);
  if (finalize) await buildStrategy(await listEmployees());

  return NextResponse.json({
    jobs: results,
    processed: created.length,
    skipped: results.filter((j) => j.status === "skipped").length,
    failed: results.filter((j) => j.status === "error").length,
    persistence: persistenceMode(),
    employees: created,
    audit,
    extractions: created.map((employee) => ({
      fileName: employee.fileName,
      employeeId: employee.id,
      aiReview: employee.extractionReview,
      aiReviewed: employee.extractionReview?.llmReviewed,
      fixesApplied: employee.extractionReview?.fixesApplied ?? 0,
      ...employee.extraction,
    })),
    reviews,
  });
}
