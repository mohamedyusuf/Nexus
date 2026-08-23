import type { ExtractionAiReview, ExtractionRow } from "./extraction-shared";
import { cleanPersonName } from "./person-name";
import type { SourceAuditEntry } from "./types";

const CACHE_KEY = "nexus-extraction-cache";

export type CachedExtraction = ExtractionRow & {
  fileName?: string;
  employeeId?: string;
  aiReview?: ExtractionAiReview;
  aiReviewed?: boolean;
  fixesApplied?: number;
};

type CachePayload = {
  updatedAt: string;
  rows: CachedExtraction[];
  audit: SourceAuditEntry[];
};

function readCache(): CachePayload {
  if (typeof window === "undefined") return { updatedAt: "", rows: [], audit: [] };
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return { updatedAt: "", rows: [], audit: [] };
    const data = JSON.parse(raw) as CachePayload;
    return { updatedAt: data.updatedAt ?? "", rows: data.rows ?? [], audit: data.audit ?? [] };
  } catch {
    return { updatedAt: "", rows: [], audit: [] };
  }
}

function writeCache(payload: CachePayload) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
}

function rowKey(row: CachedExtraction) {
  const name = cleanPersonName(row.name || "").toLowerCase();
  if (name && name !== "unknown candidate") return `name:${name}`;
  if (row.employeeId) return `id:${row.employeeId}`;
  return `file:${(row.fileName || "").trim().toLowerCase()}`;
}

export function mergeExtractionsIntoCache(
  rows: CachedExtraction[],
  audit: SourceAuditEntry[] = [],
) {
  if (!rows.length && !audit.length) return;
  const cache = readCache();
  const index = new Map(cache.rows.map((row, i) => [rowKey(row), i]));
  for (const row of rows) {
    const key = rowKey(row);
    if (!key) continue;
    const idx = index.get(key);
    if (idx !== undefined) cache.rows[idx] = row;
    else {
      cache.rows.unshift(row);
      index.set(key, 0);
    }
  }
  if (audit.length) cache.audit = [...cache.audit, ...audit];
  writeCache({ ...cache, updatedAt: new Date().toISOString() });
}

export function readExtractionCache() {
  return readCache();
}

export function clearExtractionCache() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CACHE_KEY);
}
