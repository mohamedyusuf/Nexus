import { createHash } from "crypto";
import type { SourceAuditEntry } from "./types";

export const AUDIT_STATUS = {
  UNIQUE: "Unique",
  DUPLICATE: "Duplicate",
  UNREADABLE: "Unreadable",
  TECHNICAL_ERROR: "Technical Error",
} as const;

export function fileContentHash(buffer: ArrayBuffer | Buffer): string {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  return createHash("sha256").update(buf).digest("hex");
}

export type BatchReconciliation = {
  filesReceived: number;
  uniqueProcessed: number;
  duplicates: number;
  skippedOrError: number;
  reconciled: boolean;
  batchNumber: number;
};

export function reconcileBatch(
  batchNumber: number,
  audit: SourceAuditEntry[],
  filesReceived: number,
): BatchReconciliation {
  const uniqueProcessed = audit.filter((e) => e.status === "unique").length;
  const duplicates = audit.filter((e) => e.status === "duplicate").length;
  const skippedOrError = audit.filter((e) => e.status === "skipped").length;
  const total = uniqueProcessed + duplicates + skippedOrError;
  return {
    filesReceived,
    uniqueProcessed,
    duplicates,
    skippedOrError,
    reconciled: total === filesReceived,
    batchNumber,
  };
}

export function auditStatusLabel(entry: SourceAuditEntry): string {
  if (entry.status === "unique") return AUDIT_STATUS.UNIQUE;
  if (entry.status === "duplicate") return AUDIT_STATUS.DUPLICATE;
  if (/unreadable|empty|image-only|password/i.test(entry.reason ?? "")) return AUDIT_STATUS.UNREADABLE;
  return AUDIT_STATUS.TECHNICAL_ERROR;
}
