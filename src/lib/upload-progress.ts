import type { Employee, SourceAuditEntry, UploadJob } from "./types";
import { formatBytes } from "./upload-limits";

export type UploadPhase = "scanning" | "uploading" | "extracting" | "finalizing" | "done";

export type UploadProgressState = {
  /** Completed CV count (success, skip, or error). */
  done: number;
  total: number;
  failed: number;
  skipped: number;
  /** 1-based index of the CV currently in flight. */
  fileIndex: number;
  current?: string;
  phase: UploadPhase;
  /** 0–1 progress within the current CV (upload bytes + server processing). */
  fileProgress: number;
  uploadLoaded?: number;
  uploadTotal?: number;
  startedAt: number;
};

/** One slot per CV plus one for bank-wide finalization. */
export function totalProgressUnits(total: number) {
  return Math.max(1, total + 1);
}

export function computeExactPercent(state: UploadProgressState): number {
  const units = totalProgressUnits(state.total);
  if (state.phase === "done") return 100;
  if (state.phase === "scanning") return 0;
  if (state.phase === "finalizing") {
    return Math.min(99.9, ((state.total + 0.65) / units) * 100);
  }

  const inFlight =
    state.phase === "uploading" || state.phase === "extracting"
      ? Math.min(0.999, Math.max(0, state.fileProgress))
      : 0;

  return Math.min(99.9, ((state.done + inFlight) / units) * 100);
}

export function progressStepLabel(state: UploadProgressState): string {
  switch (state.phase) {
    case "scanning":
      return "Scanning selection…";
    case "uploading":
      if (state.uploadTotal && state.uploadLoaded != null) {
        return `Uploading ${formatBytes(state.uploadLoaded)} / ${formatBytes(state.uploadTotal)}`;
      }
      return "Uploading file…";
    case "extracting":
      return "Extracting, AI review & applying fixes…";
    case "finalizing":
      return "Building bank-wide strategy…";
    case "done":
      return "Complete";
    default:
      return "";
  }
}

type UploadApiResult = {
  jobs: UploadJob[];
  failed: number;
  skipped?: number;
  employees?: Employee[];
  audit?: SourceAuditEntry[];
  reviews?: Array<{ fileName: string; aiReview: import("./extraction-shared").ExtractionAiReview }>;
  extractions?: Array<{
    fileName?: string;
    employeeId?: string;
    aiReview?: import("./extraction-shared").ExtractionAiReview;
    aiReviewed?: boolean;
    fixesApplied?: number;
    name: string;
    employer: string;
    department: string;
    position: string;
    years: string;
    training: string;
  }>;
};

/** Upload a single CV with real XMLHttpRequest byte progress. */
export function uploadSingleCv(
  file: File,
  handlers: {
    onBytes: (loaded: number, total: number) => void;
    onUploadComplete?: () => void;
  },
  signal?: AbortSignal,
): Promise<UploadApiResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append("files", file);
    let uploadFinished = false;

    const abort = () => {
      xhr.abort();
      reject(new DOMException("Upload cancelled", "AbortError"));
    };
    signal?.addEventListener("abort", abort, { once: true });

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        handlers.onBytes(event.loaded, event.total);
        if (!uploadFinished && event.loaded >= event.total) {
          uploadFinished = true;
          handlers.onUploadComplete?.();
        }
      }
    });

    xhr.addEventListener("load", () => {
      signal?.removeEventListener("abort", abort);
      if (!uploadFinished) handlers.onUploadComplete?.();
      let message = xhr.responseText || `Request failed: ${xhr.status}`;
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as UploadApiResult);
          return;
        } catch {
          message = "Invalid server response";
        }
      } else {
        try {
          const json = JSON.parse(xhr.responseText) as { error?: string };
          if (json.error) message = json.error;
        } catch {
          /* plain text */
        }
      }
      reject(new Error(message));
    });

    xhr.addEventListener("error", () => {
      signal?.removeEventListener("abort", abort);
      reject(new Error("Network error during upload"));
    });

    xhr.addEventListener("abort", () => {
      signal?.removeEventListener("abort", abort);
      reject(new DOMException("Upload cancelled", "AbortError"));
    });

    xhr.open("POST", "/api/upload");
    xhr.send(form);
  });
}

/** Map upload byte ratio into the current file's 0–1 slot (upload ≈ first 42%). */
export function fileProgressFromUploadBytes(loaded: number, total: number): number {
  if (!total) return 0.08;
  const ratio = Math.min(1, loaded / total);
  return 0.04 + ratio * 0.38;
}

/** Server-side extract + parse — shown after bytes are sent. */
export const FILE_PROGRESS_EXTRACTING = 0.48;
