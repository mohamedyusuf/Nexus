"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PageHeader, PriorityPill } from "@/components/ui";
import { api } from "@/lib/client";
import type { CachedExtraction } from "@/lib/extraction-cache";
import { mergeExtractionsIntoCache } from "@/lib/extraction-cache";
import type { ExtractionAiReview } from "@/lib/extraction-shared";
import { aiReviewStatusLabel } from "@/lib/extraction-shared";
import { mergeWorkforceIntoCache } from "@/lib/workforce-cache";
import { formatBytes } from "@/lib/upload-limits";
import {
  computeExactPercent,
  FILE_PROGRESS_EXTRACTING,
  fileProgressFromUploadBytes,
  progressStepLabel,
  uploadSingleCv,
  type UploadProgressState,
} from "@/lib/upload-progress";
import type { UploadJob } from "@/lib/types";

const ALLOWED = /\.(pdf|docx|doc|txt)$/i;

type FileSystemEntryLike = {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (ok: (file: File) => void, err?: (error: Error) => void) => void;
  createReader?: () => {
    readEntries: (ok: (entries: FileSystemEntryLike[]) => void, err?: (error: Error) => void) => void;
  };
};

type UploadConfig = {
  batchSize: number;
  maxBatch?: number;
  maxPayloadBytes?: number;
  maxFileBytes?: number;
  serverless?: boolean;
  persistence?: "blob" | "file" | "memory";
  aiReview?: {
    enabled: boolean;
    provider: string;
    model: string;
    reason?: string;
    vercel: boolean;
  };
};

function isCvFile(file: File) {
  if (file.name.startsWith(".")) return false;
  if (file.name === ".DS_Store") return false;
  if (file.webkitRelativePath?.includes("__MACOSX")) return false;
  return ALLOWED.test(file.name);
}

function displayName(file: File) {
  return file.webkitRelativePath || file.name;
}

async function walkEntry(entry: FileSystemEntryLike, out: File[]) {
  if (entry.isFile && entry.file) {
    const file = await new Promise<File>((resolve, reject) => entry.file!(resolve, reject));
    if (isCvFile(file)) out.push(file);
    return;
  }
  if (!entry.isDirectory || !entry.createReader) return;
  const reader = entry.createReader();
  const readAll = async () => {
    const batch = await new Promise<FileSystemEntryLike[]>((resolve, reject) =>
      reader.readEntries(resolve, reject),
    );
    if (!batch.length) return;
    for (const child of batch) await walkEntry(child, out);
    await readAll();
  };
  await readAll();
}

async function filesFromDrop(event: React.DragEvent): Promise<File[]> {
  const items = [...event.dataTransfer.items];
  const collected: File[] = [];
  const entries = items
    .map((item) => item.webkitGetAsEntry?.() as FileSystemEntryLike | null)
    .filter((entry): entry is FileSystemEntryLike => Boolean(entry));

  if (entries.length) {
    for (const entry of entries) await walkEntry(entry, collected);
    return collected;
  }

  return [...event.dataTransfer.files].filter(isCvFile);
}

function elapsedLabel(startedAt: number) {
  const sec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

type SessionAiReview = {
  fileName: string;
  status: UploadJob["status"];
  duplicateOf?: string;
  aiReview?: ExtractionAiReview;
};

function AiReviewSummary({ review }: { review: ExtractionAiReview }) {
  if (!review.llmReviewed) {
    return <span className="text-muted">{aiReviewStatusLabel(review)}</span>;
  }

  const passLabel = review.reviewPasses && review.reviewPasses > 1 ? ` (${review.reviewPasses} passes)` : "";

  if (!review.fixesApplied) {
    return <span className="text-gold">OK — no corrections needed{passLabel}</span>;
  }

  return (
    <ul className="space-y-1.5">
      {review.reviewPasses && review.reviewPasses > 1 ? (
        <li className="text-[11px] uppercase tracking-wider text-muted">{review.reviewPasses} review passes</li>
      ) : null}
      {review.fixes.map((fix, index) => (
        <li key={`${fix.field}-${index}`} className="text-[12px] leading-snug">
          <span className="font-medium text-gold">{fix.field}</span>
          <span className="text-muted"> · </span>
          <span className="text-muted line-through">{fix.from}</span>
          <span className="text-muted"> → </span>
          <span>{fix.to}</span>
        </li>
      ))}
    </ul>
  );
}

export default function UploadPage() {
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const [extractions, setExtractions] = useState<CachedExtraction[]>([]);
  const [aiReviews, setAiReviews] = useState<SessionAiReview[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState<UploadProgressState | null>(null);
  const [uploadConfig, setUploadConfig] = useState<UploadConfig>({ batchSize: 1 });
  const [tick, setTick] = useState(0);
  const cancelRef = useRef(false);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<UploadConfig>("/api/upload")
      .then(setUploadConfig)
      .catch(() => setUploadConfig({ batchSize: 1 }));
  }, []);

  useEffect(() => {
    if (!busy || !progress) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 500);
    return () => window.clearInterval(id);
  }, [busy, progress]);

  async function ingest(files: File[]) {
    setError("");
    setProgress({
      done: 0,
      total: 0,
      failed: 0,
      skipped: 0,
      fileIndex: 0,
      fileProgress: 0,
      phase: "scanning",
      startedAt: Date.now(),
    });
    setBusy(true);
    setJobs([]);
    setExtractions([]);

    const cvs = files.filter(isCvFile);
    if (!cvs.length) {
      setBusy(false);
      setProgress(null);
      setError("No PDF, DOCX, DOC, or TXT CVs found in that selection.");
      return;
    }

    const maxFileBytes = uploadConfig.maxFileBytes ?? 4 * 1024 * 1024;
    const oversized = cvs.filter((f) => f.size > maxFileBytes);
    if (oversized.length) {
      setBusy(false);
      setProgress(null);
      setError(
        `${oversized.length} file(s) exceed ${formatBytes(maxFileBytes)}${uploadConfig.serverless ? " (Vercel limit)" : ""}, e.g. ${displayName(oversized[0])}.`,
      );
      return;
    }

    cancelRef.current = false;
    const startedAt = Date.now();
    let failed = 0;
    let skipped = 0;
    let done = 0;

    setProgress({
      done: 0,
      total: cvs.length,
      failed: 0,
      skipped: 0,
      fileIndex: 1,
      fileProgress: 0,
      phase: "uploading",
      current: displayName(cvs[0]),
      uploadLoaded: 0,
      uploadTotal: cvs[0].size,
      startedAt,
    });

    try {
      for (let index = 0; index < cvs.length; index++) {
        if (cancelRef.current) break;

        const file = cvs[index];
        const name = displayName(file);

        setProgress((prev) =>
          prev
            ? {
                ...prev,
                fileIndex: index + 1,
                phase: "uploading",
                current: name,
                fileProgress: 0.02,
                uploadLoaded: 0,
                uploadTotal: file.size,
              }
            : prev,
        );

        const result = await uploadSingleCv(file, {
          onBytes: (loaded, total) => {
            setProgress((prev) =>
              prev
                ? {
                    ...prev,
                    phase: "uploading",
                    uploadLoaded: loaded,
                    uploadTotal: total,
                    fileProgress: fileProgressFromUploadBytes(loaded, total),
                  }
                : prev,
            );
          },
          onUploadComplete: () => {
            setProgress((prev) =>
              prev
                ? {
                    ...prev,
                    phase: "extracting",
                    fileProgress: FILE_PROGRESS_EXTRACTING,
                    uploadLoaded: undefined,
                    uploadTotal: undefined,
                  }
                : prev,
            );
          },
        });

        if (result.extractions?.length || result.employees?.length || result.jobs?.length) {
          mergeExtractionsIntoCache(result.extractions ?? []);
          mergeWorkforceIntoCache({
            employees: result.employees ?? [],
            jobs: result.jobs ?? [],
            audit: result.audit ?? [],
          });
          if (result.extractions?.length) {
            setExtractions((prev) => [...result.extractions!, ...prev].slice(0, 120));
          }
          if (result.reviews?.length) {
            setAiReviews((prev) =>
              [
                ...result.reviews!.map((entry) => {
                  const job = result.jobs.find((j) => j.fileName === entry.fileName);
                  return {
                    fileName: entry.fileName,
                    aiReview: entry.aiReview,
                    status: job?.status ?? "done",
                    duplicateOf: job?.duplicateOf,
                  };
                }),
                ...prev,
              ].slice(0, 120),
            );
          }
        }

        failed += result.failed;
        skipped += result.skipped ?? result.jobs.filter((job) => job.status === "skipped").length;
        done += 1;
        setJobs((prev) => [...result.jobs, ...prev].slice(0, 120));
        setProgress((prev) =>
          prev
            ? {
                ...prev,
                done,
                failed,
                skipped,
                fileProgress: 1,
                phase: index + 1 < cvs.length ? "uploading" : prev.phase,
                current: index + 1 < cvs.length ? displayName(cvs[index + 1]) : name,
                uploadLoaded: undefined,
                uploadTotal: undefined,
              }
            : prev,
        );
      }

      if (!cancelRef.current && done > 0) {
        setProgress((prev) =>
          prev
            ? {
                ...prev,
                phase: "finalizing",
                current: "Building bank-wide strategy…",
                fileProgress: 0,
                fileIndex: prev.total,
              }
            : prev,
        );
        await api("/api/upload?finalize=1", { method: "POST", body: new FormData() });
      }

      setProgress((prev) =>
        prev
          ? {
              ...prev,
              phase: "done",
              done,
              fileProgress: 1,
              current: undefined,
              uploadLoaded: undefined,
              uploadTotal: undefined,
            }
          : prev,
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Upload stopped.");
      } else {
        setError(err instanceof Error ? err.message : "Upload failed");
      }
    } finally {
      setBusy(false);
      if (folderInputRef.current) folderInputRef.current.value = "";
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  const pct = progress ? computeExactPercent(progress) : 0;
  const pctLabel = progress ? pct.toFixed(1) : "0.0";
  const elapsed = progress ? elapsedLabel(progress.startedAt) : "";
  const stepLabel = progress ? progressStepLabel(progress) : "";
  void tick;

  return (
    <div>
      <PageHeader
        kicker="Ingestion"
        title="Upload & extract CV data"
        subtitle={
          uploadConfig.serverless
            ? uploadConfig.persistence === "memory"
              ? "Each CV is parsed with the same extraction engine as the Data Extraction sheet. Add BLOB_READ_WRITE_TOKEN on Vercel for shared persistence."
              : "Vercel mode: one CV per request (4 MB limit). Upload and extraction use one shared analysis pipeline."
            : "Select a folder or drop CV files. Each file is analysed, AI-reviewed via OpenRouter, and auto-corrected when configured — name, employer, department, position, years, and training."
        }
      />

      {uploadConfig.aiReview && !uploadConfig.aiReview.enabled ? (
        <div className="mt-6 border border-amber-500/40 bg-amber-500/10 px-5 py-4 text-sm text-amber-100">
          <div className="font-medium text-amber-200">AI review is off</div>
          <p className="mt-1 text-amber-100/90">
            {uploadConfig.aiReview.reason ??
              "Set OPENROUTER_API_KEY to enable OpenRouter extraction review on upload."}
          </p>
          {uploadConfig.aiReview.vercel ? (
            <p className="mt-2 text-xs text-amber-100/70">
              Vercel → your project → Settings → Environment Variables → add{" "}
              <code className="text-amber-100">OPENROUTER_API_KEY</code>, then redeploy.
            </p>
          ) : null}
        </div>
      ) : uploadConfig.aiReview?.enabled ? (
        <div className="mt-6 border border-line px-5 py-3 text-sm text-muted">
          AI review enabled via OpenRouter ({uploadConfig.aiReview.model})
        </div>
      ) : null}

      <div
        className={`panel flex min-h-[280px] flex-col items-center justify-center border-dashed px-8 text-center ${
          drag ? "border-gold bg-gold/5" : ""
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={async (e) => {
          e.preventDefault();
          setDrag(false);
          if (busy) return;
          const dropped = await filesFromDrop(e);
          void ingest(dropped);
        }}
      >
        <div className="font-serif text-2xl">Select a CV folder, or drop one here</div>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Built for full HR exports. Nested folders are walked automatically. Hidden files and macOS metadata are skipped.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <label className="cursor-pointer border border-gold bg-gold/10 px-5 py-2 text-sm text-gold">
            {busy ? "Analysing…" : "Select folder"}
            <input
              ref={folderInputRef}
              type="file"
              className="hidden"
              disabled={busy}
              multiple
              {...{ webkitdirectory: "", directory: "" }}
              onChange={(e) => {
                const list = [...(e.target.files ?? [])];
                if (list.length) void ingest(list);
              }}
            />
          </label>
          <label className="cursor-pointer border border-line px-5 py-2 text-sm text-muted hover:border-gold hover:text-gold">
            Select files
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.doc,.txt"
              className="hidden"
              disabled={busy}
              onChange={(e) => {
                const list = [...(e.target.files ?? [])];
                if (list.length) void ingest(list);
              }}
            />
          </label>
          {busy ? (
            <button
              type="button"
              className="border border-rose/40 px-5 py-2 text-sm text-rose"
              onClick={() => {
                cancelRef.current = true;
              }}
            >
              Stop after this file
            </button>
          ) : null}
        </div>
        {error ? <p className="mt-4 text-sm text-rose">{error}</p> : null}
      </div>

      {progress ? (
        <div className="panel mt-6 p-5">
          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] uppercase tracking-[0.16em] text-muted">
                {progress.phase === "done"
                  ? "Ingest complete"
                  : progress.phase === "finalizing"
                    ? "Finalizing"
                    : progress.phase === "scanning"
                      ? "Scanning folder"
                      : "Extracting CV data"}
              </div>
              <div className="mt-2 font-serif text-3xl tabular-nums">{pctLabel}%</div>
              <div className="mt-1 text-sm text-muted">
                {progress.phase === "scanning" ? (
                  "Reading files…"
                ) : progress.phase === "done" ? (
                  <>
                    {progress.done.toLocaleString()} / {progress.total.toLocaleString()} CVs processed
                  </>
                ) : progress.phase === "finalizing" ? (
                  <>Step {progress.total + 1} of {progress.total + 1} · strategy synthesis</>
                ) : (
                  <>
                    CV {Math.min(progress.fileIndex, progress.total).toLocaleString()} of{" "}
                    {progress.total.toLocaleString()} · {progress.done.toLocaleString()} complete
                  </>
                )}
              </div>
              {stepLabel ? <div className="mt-2 text-sm text-gold">{stepLabel}</div> : null}
              {progress.current ? (
                <div className="mt-1 max-w-2xl truncate text-[13px] text-muted">{progress.current}</div>
              ) : null}
            </div>
            <div className="shrink-0 text-right text-sm tabular-nums text-muted">
              {progress.phase === "scanning" ? (
                "Please wait"
              ) : (
                <>
                  {elapsed} elapsed
                  <br />
                  {progress.failed.toLocaleString()} failed · {progress.skipped.toLocaleString()} duplicates
                  {busy ? "" : " · finished"}
                </>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1 flex justify-between text-[11px] uppercase tracking-wider text-muted">
              <span>Overall progress</span>
              <span>{pctLabel}%</span>
            </div>
            <div className="h-2.5 overflow-hidden bg-surface-2">
              <div
                className="h-full bg-gold transition-[width] duration-150 ease-out"
                style={{ width: `${Math.max(pct, busy ? 0.5 : 0)}%` }}
              />
            </div>
          </div>

          {progress.phase === "uploading" || progress.phase === "extracting" ? (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-[11px] uppercase tracking-wider text-muted">
                <span>Current file</span>
                <span>{Math.round(progress.fileProgress * 100)}%</span>
              </div>
              <div className="h-1 overflow-hidden bg-surface-2/80">
                <div
                  className={`h-full transition-[width] duration-150 ease-out ${
                    progress.phase === "extracting" ? "bg-gold/70" : "bg-gold/90"
                  }`}
                  style={{ width: `${Math.max(progress.fileProgress * 100, 2)}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {aiReviews.length ? (
        <div className="panel mt-6 overflow-auto">
          <div className="border-b border-line px-5 py-3">
            <div className="text-[12px] uppercase tracking-[0.16em] text-gold">AI review results (this session)</div>
            <div className="mt-1 text-[13px] text-muted">
              OpenRouter AI checks each extraction against the CV and auto-applies supported corrections.
            </div>
          </div>
          <table className="w-full min-w-[960px] text-left text-[13px]">
            <thead className="text-[11px] uppercase tracking-wider text-muted">
              <tr className="border-b border-line">
                <th className="px-5 py-3 font-normal">File</th>
                <th className="px-5 py-3 font-normal">Status</th>
                <th className="px-5 py-3 font-normal">AI corrections</th>
              </tr>
            </thead>
            <tbody>
              {aiReviews.map((entry, index) => (
                <tr key={`${entry.fileName}-${index}`} className="border-b border-line/70 align-top">
                  <td className="max-w-[220px] truncate px-5 py-3">{entry.fileName}</td>
                  <td className="px-5 py-3 text-muted">
                    {entry.status === "skipped" && entry.duplicateOf
                      ? `Duplicate of ${entry.duplicateOf}`
                      : entry.status}
                  </td>
                  <td className="px-5 py-3">
                    {entry.aiReview ? (
                      <AiReviewSummary review={entry.aiReview} />
                    ) : (
                      <span className="text-muted">Not reviewed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {extractions.length ? (
        <div className="panel mt-6 overflow-auto">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <div className="text-[12px] uppercase tracking-[0.16em] text-muted">Extracted data (this session)</div>
            <Link href="/extraction" className="text-[12px] text-gold hover:underline">
              Open full extraction sheet →
            </Link>
          </div>
          <table className="w-full min-w-[960px] text-left text-[13px]">
            <thead className="text-[11px] uppercase tracking-wider text-muted">
              <tr className="border-b border-line">
                <th className="px-5 py-3 font-normal">Name</th>
                <th className="px-5 py-3 font-normal">Employer</th>
                <th className="px-5 py-3 font-normal">Department</th>
                <th className="px-5 py-3 font-normal">Position</th>
                <th className="px-5 py-3 font-normal">Years</th>
                <th className="px-5 py-3 font-normal">AI</th>
                <th className="px-5 py-3 font-normal">File</th>
              </tr>
            </thead>
            <tbody>
              {extractions.map((row, index) => (
                <tr key={`${row.name}-${index}`} className="border-b border-line/70 align-top">
                  <td className="px-5 py-3 font-medium">{row.name}</td>
                  <td className="px-5 py-3">{row.employer}</td>
                  <td className="px-5 py-3">{row.department}</td>
                  <td className="px-5 py-3">{row.position}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-gold">{row.years}</td>
                  <td className="px-5 py-3 text-[12px]">
                    {row.aiReview ? (
                      <AiReviewSummary review={row.aiReview} />
                    ) : row.aiReviewed ? (
                      <span className="text-gold">Reviewed</span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="max-w-[200px] truncate px-5 py-3 text-muted">{row.fileName ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {jobs.length ? (
        <div className="panel mt-6 overflow-hidden">
          <div className="border-b border-line px-5 py-3 text-[12px] uppercase tracking-[0.16em] text-muted">
            Latest analysed files
          </div>
          <table className="w-full text-left text-[13px]">
            <thead className="text-[11px] uppercase tracking-wider text-muted">
              <tr className="border-b border-line">
                <th className="px-5 py-3 font-normal">File</th>
                <th className="px-5 py-3 font-normal">Status</th>
                <th className="px-5 py-3 font-normal">Profile</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id} className="border-b border-line/70">
                  <td className="px-5 py-3">{job.fileName}</td>
                  <td className="px-5 py-3">
                    <PriorityPill
                      priority={
                        job.status === "error" ? "Critical" : job.status === "skipped" ? "Medium" : job.status === "done" ? "Low" : "Medium"
                      }
                    />
                    <span className="ml-2 text-muted">{job.status}</span>
                    {job.aiReviewed ? (
                      <div className="mt-1 text-[12px] text-muted">
                        AI reviewed
                        {job.fixesApplied ? ` · ${job.fixesApplied} field${job.fixesApplied === 1 ? "" : "s"} corrected` : ""}
                      </div>
                    ) : null}
                    {job.duplicateOf ? <div className="mt-1 text-muted">Duplicate of {job.duplicateOf}</div> : null}
                    {job.error && job.status === "error" ? <div className="mt-1 text-rose">{job.error}</div> : null}
                  </td>
                  <td className="px-5 py-3">
                    {job.employeeId ? (
                      <Link href={`/employees/${job.employeeId}`} className="text-gold">
                        Open analysis
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
