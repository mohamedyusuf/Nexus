"use client";

import { useEffect, useMemo, useState } from "react";
import { downloadExtractionExcel, fetchExtraction, ensureSeeded } from "@/lib/client";
import { readExtractionCache, clearExtractionCache } from "@/lib/extraction-cache";
import { aiReviewStatusLabel, type ExtractionRowWithReview } from "@/lib/extraction-shared";
import { EXTRACTION_BATCH_SIZE, EXTRACTION_DISPLAY_HEADERS, EXTRACTION_REFERENCE_LABEL, splitTrainingItems } from "@/lib/extraction-shared";
import type { SourceAuditEntry } from "@/lib/types";
import { PageHeader } from "@/components/ui";

type SkippedFile = { fileName: string; reason: string };

type Response = {
  asOf?: string;
  batchSize?: number;
  total: number;
  uniqueCount?: number;
  rows: ExtractionRowWithReview[];
  audit?: SourceAuditEntry[];
  skipped?: SkippedFile[];
  persistence?: "blob" | "file" | "memory";
  fromBrowserCache?: boolean;
};

function TrainingCell({ value }: { value: string }) {
  const items = splitTrainingItems(value);

  if (!items.length) {
    return <span className="text-[12px] text-muted">None listed</span>;
  }

  return (
    <ul className="space-y-1.5">
      {items.map((item, index) => (
        <li key={`${item}-${index}`} className="flex gap-2 text-[12px] leading-snug text-ink">
          <span className="mt-[6px] h-1 w-1 shrink-0 bg-gold" />
          <span className="min-w-0 break-words whitespace-normal">{item}</span>
        </li>
      ))}
    </ul>
  );
}

function auditLabel(entry: SourceAuditEntry): string {
  if (entry.status === "unique") return "Unique";
  if (entry.status === "duplicate") return `Duplicate of ${entry.duplicateOf || entry.candidateName || "Unknown"}`;
  return `Skipped — ${entry.reason || "Technical error"}`;
}

function AiReviewCell({ row }: { row: ExtractionRowWithReview }) {
  const review = row.aiReview;
  if (!review?.llmReviewed) {
    return <span className="text-[12px] text-muted">{aiReviewStatusLabel(review)}</span>;
  }
  if (!review.fixesApplied) {
    return <span className="text-[12px] text-gold">OK</span>;
  }
  return (
    <ul className="space-y-1">
      {review.fixes.map((fix, index) => (
        <li key={`${fix.field}-${index}`} className="text-[12px] leading-snug">
          <span className="font-medium text-gold">{fix.field}</span>
          <span className="text-muted"> {fix.from} → {fix.to}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ExtractionPage() {
  const [data, setData] = useState<Response | null>(null);
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const [batch, setBatch] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  async function load(nextSource = source) {
    await ensureSeeded();
    const response = await fetchExtraction(nextSource);

    if (!response.rows.length && response.persistence !== "memory") {
      const cache = readExtractionCache();
      if (cache.rows.length) clearExtractionCache();
    }

    setData(response);
    setBatch(1);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query || !data) return data?.rows ?? [];
    return data.rows.filter((row) =>
      [row.name, row.employer, row.department, row.position, row.training].join(" ").toLowerCase().includes(query),
    );
  }, [data, q]);

  const batchSize = data?.batchSize ?? EXTRACTION_BATCH_SIZE;
  const totalBatches = Math.max(1, Math.ceil(rows.length / batchSize));
  const safeBatch = Math.min(batch, totalBatches);
  const start = (safeBatch - 1) * batchSize;
  const visible = rows.slice(start, start + batchSize);
  const remaining = Math.max(0, rows.length - start - visible.length);
  const audit = data?.audit ?? [];
  const skipped = data?.skipped ?? [];

  return (
    <div>
      <PageHeader
        kicker="Data Extraction"
        title="CV extraction sheet"
        subtitle={
          data?.fromBrowserCache
            ? "Showing extraction data saved in your browser (Vercel server storage is not configured). Add BLOB_READ_WRITE_TOKEN on Vercel for shared persistence."
            : data?.persistence === "memory"
              ? "Server has no persistent storage — upload CVs again or configure Vercel Blob (BLOB_READ_WRITE_TOKEN)."
              : `Specialized Recruitment & Talent Analyst extract as of ${EXTRACTION_REFERENCE_LABEL}. AI review enforces full-time years (no internships), bank/employer mapping, department categories, and certifications-only training. Unique profiles shown ${EXTRACTION_BATCH_SIZE} at a time.`
        }
        actions={
          <button
            type="button"
            disabled={exporting || !rows.length}
            onClick={() => {
              setExportError("");
              setExporting(true);
              void downloadExtractionExcel(source)
                .catch((error) => {
                  setExportError(error instanceof Error ? error.message : "Excel export failed.");
                })
                .finally(() => setExporting(false));
            }}
            className="border border-gold bg-gold/10 px-4 py-2 text-sm text-gold disabled:opacity-50"
          >
            {exporting ? "Exporting…" : "Download Excel"}
          </button>
        }
      />

      {exportError ? <p className="mb-4 text-sm text-rose">{exportError}</p> : null}

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setBatch(1);
          }}
          placeholder="Search extracted rows…"
          className="min-w-[240px] flex-1 border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-gold"
        />
        {[
          ["", "All"],
          ["known-cv", "Submitted CVs"],
          ["upload", "Uploaded CVs"],
          ["demo", "Modelled"],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => {
              setSource(value);
              load(value);
            }}
            className={`border px-3 py-1 text-[12px] ${source === value ? "border-gold text-gold" : "border-line text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="panel mb-4 max-h-80 overflow-auto">
        <div className="sticky top-0 border-b border-line bg-surface-2 px-4 py-3 text-[11px] uppercase tracking-[0.08em] text-muted">
          Source audit · {audit.length.toLocaleString()} files
        </div>
        {audit.length ? (
          <ol className="divide-y divide-line/70 text-[13px]">
            {audit.map((entry, index) => (
              <li key={`${entry.fileName}-${index}`} className="flex gap-3 px-4 py-2">
                <span className="w-8 shrink-0 text-muted">{index + 1}.</span>
                <span className="min-w-0 flex-1 break-all">{entry.fileName}</span>
                <span className={entry.status === "unique" ? "shrink-0 text-gold" : "shrink-0 text-muted"}>
                  {auditLabel(entry)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-muted">No source files yet. Upload CVs to build the audit.</p>
        )}
      </div>

      <div className="panel overflow-auto">
        <table className="w-full min-w-[1200px] text-left text-[13px]">
          <colgroup>
            <col className="w-[160px]" />
            <col className="w-[180px]" />
            <col className="w-[130px]" />
            <col className="w-[190px]" />
            <col className="w-[110px]" />
            <col className="w-[200px]" />
            <col />
          </colgroup>
          <thead className="sticky top-0 z-10 bg-surface-2 text-[11px] uppercase tracking-[0.08em] text-muted">
            <tr>
              {EXTRACTION_DISPLAY_HEADERS.map((header) => (
                <th
                  key={header.key}
                  title={header.full}
                  className="whitespace-nowrap px-4 py-3 font-normal"
                >
                  {header.label}
                </th>
              ))}
              <th className="whitespace-nowrap px-4 py-3 font-normal">AI review</th>
            </tr>
          </thead>
          <tbody>
            {visible.length ? (
              visible.map((row, idx) => (
                <tr key={`${row.name}-${start + idx}`} className="border-t border-line/70 align-top hover:bg-surface-2/40">
                  <td className="px-4 py-3 font-medium">{row.name}</td>
                  <td className="px-4 py-3">{row.employer}</td>
                  <td className="px-4 py-3">{row.department}</td>
                  <td className="px-4 py-3">{row.position}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-gold">{row.years}</td>
                  <td className="min-w-[380px] max-w-[560px] px-4 py-3">
                    <TrainingCell value={row.training} />
                  </td>
                  <td className="min-w-[180px] px-4 py-3">
                    <AiReviewCell row={row} />
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-muted">
                  No extracted rows yet. Upload CVs to populate this sheet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-[12px] text-muted">
          <span>
            Batch {safeBatch} Complete. {remaining} unique files remaining.
            {remaining > 0 ? " Please type 'Continue' to receive the next batch." : ""}
          </span>
          <div className="flex items-center gap-2">
            {safeBatch > 1 ? (
              <button
                type="button"
                className="border border-line px-3 py-1 text-muted hover:border-gold hover:text-gold"
                onClick={() => setBatch((value) => Math.max(1, value - 1))}
              >
                Previous
              </button>
            ) : null}
            {remaining > 0 ? (
              <button
                type="button"
                className="border border-gold bg-gold/10 px-3 py-1 text-gold"
                onClick={() => setBatch((value) => value + 1)}
              >
                Continue
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="panel mt-4">
        <div className="border-b border-line px-4 py-3 text-[11px] uppercase tracking-[0.08em] text-muted">
          Skipped files report
        </div>
        {skipped.length ? (
          <ul className="divide-y divide-line/70 text-[13px]">
            {skipped.map((entry, index) => (
              <li key={`${entry.fileName}-${index}`} className="px-4 py-3">
                <div className="font-medium">{entry.fileName}</div>
                <div className="mt-1 text-rose">{entry.reason}</div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-sm text-muted">No files skipped due to technical errors.</p>
        )}
      </div>
    </div>
  );
}
