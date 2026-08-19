"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { PageHeader, PriorityPill } from "@/components/ui";
import { api } from "@/lib/client";
import type { UploadJob } from "@/lib/types";

const ALLOWED = /\.(pdf|docx|txt)$/i;
const BATCH_SIZE = 20;

type FileSystemEntryLike = {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (ok: (file: File) => void, err?: (error: Error) => void) => void;
  createReader?: () => {
    readEntries: (ok: (entries: FileSystemEntryLike[]) => void, err?: (error: Error) => void) => void;
  };
};

function isCvFile(file: File) {
  if (file.name.startsWith(".")) return false;
  if (file.name === ".DS_Store") return false;
  if (file.webkitRelativePath?.includes("__MACOSX")) return false;
  return ALLOWED.test(file.name);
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

export default function UploadPage() {
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; failed: number; skipped: number } | null>(null);
  const cancelRef = useRef(false);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function ingest(files: File[]) {
    const cvs = files.filter(isCvFile);
    if (!cvs.length) {
      setError("No PDF, DOCX, or TXT CVs found in that selection.");
      return;
    }

    cancelRef.current = false;
    setBusy(true);
    setError("");
    setProgress({ done: 0, total: cvs.length, failed: 0, skipped: 0 });
    setJobs([]);

    let failed = 0;
    let skipped = 0;
    try {
      for (let i = 0; i < cvs.length; i += BATCH_SIZE) {
        if (cancelRef.current) break;
        const chunk = cvs.slice(i, i + BATCH_SIZE);
        const form = new FormData();
        chunk.forEach((file) => form.append("files", file));
        const result = await api<{ jobs: UploadJob[]; failed: number; skipped?: number }>("/api/upload", {
          method: "POST",
          body: form,
        });
        failed += result.failed;
        skipped += result.skipped ?? result.jobs.filter((job) => job.status === "skipped").length;
        setJobs((prev) => [...result.jobs, ...prev].slice(0, 80));
        setProgress({ done: Math.min(i + chunk.length, cvs.length), total: cvs.length, failed, skipped });
      }
      await api("/api/upload?finalize=1", { method: "POST", body: new FormData() });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
      if (folderInputRef.current) folderInputRef.current.value = "";
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  const pct = progress?.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div>
      <PageHeader
        kicker="Ingestion"
        title="Upload employee CVs"
        subtitle="Select a folder of 3,000+ CVs, drop it here, or pick individual files. PDF, DOCX, and TXT are accepted, including nested department folders. Files are analysed in batches so the bank-wide TNA stays available while intake runs."
      />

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
          const files = await filesFromDrop(e);
          ingest(files);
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
              onChange={(e) => ingest([...(e.target.files ?? [])])}
            />
          </label>
          <label className="cursor-pointer border border-line px-5 py-2 text-sm text-muted hover:border-gold hover:text-gold">
            Select files
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.txt"
              className="hidden"
              disabled={busy}
              onChange={(e) => ingest([...(e.target.files ?? [])])}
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
              Stop after this batch
            </button>
          ) : null}
        </div>
        {error ? <p className="mt-4 text-sm text-rose">{error}</p> : null}
      </div>

      {progress ? (
        <div className="panel mt-6 p-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-muted">Folder ingest</div>
              <div className="mt-2 font-serif text-2xl">
                {progress.done.toLocaleString()} / {progress.total.toLocaleString()} CVs
              </div>
            </div>
            <div className="text-right text-sm text-muted">
              {pct}% · {progress.failed.toLocaleString()} failed · {progress.skipped.toLocaleString()} duplicates
              {busy ? " · analysing" : " · complete"}
            </div>
          </div>
          <div className="mt-4 h-2 bg-surface-2">
            <div className="h-full bg-gold" style={{ width: `${pct}%` }} />
          </div>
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
