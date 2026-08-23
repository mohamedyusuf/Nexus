import { EXTRACTION_BATCH_SIZE } from "./extraction-shared";
import { readExtractionCache } from "./extraction-cache";
import type { Employee } from "./types";
import { computeGapMatrix, computeTnaReport, computeWorkforceStats } from "./workforce-metrics";
import {
  filterEmployees,
  paginateEmployees,
  readWorkforceCache,
  clearWorkforceCache,
} from "./workforce-cache";

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (!res.ok) {
    const text = await res.text();
    let message = text;
    try {
      const json = JSON.parse(text) as { error?: string };
      if (json.error) message = json.error;
    } catch {
      /* plain text response */
    }
    if (res.status === 413 && !/vercel|too large/i.test(message)) {
      message = "File too large for Vercel — upload one CV at a time (max ~4 MB per request).";
    }
    throw new Error(message || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

type PersistenceMode = "blob" | "file" | "memory";

let persistenceModeCache: PersistenceMode | null = null;

export async function getPersistenceMode(): Promise<PersistenceMode> {
  if (persistenceModeCache) return persistenceModeCache;
  const status = await api<{ persistence?: PersistenceMode }>("/api/seed");
  persistenceModeCache = status.persistence ?? "file";
  return persistenceModeCache;
}

export function resetPersistenceModeCache() {
  persistenceModeCache = null;
}

function cachedWorkforceEmployees(source = "") {
  const { employees } = readWorkforceCache();
  if (!source) return employees;
  return employees.filter((employee) => employee.source === source);
}

export async function ensureSeeded() {
  const status = await api<{ seeded: boolean; total: number; persistence?: PersistenceMode }>("/api/seed");
  if (status.persistence) persistenceModeCache = status.persistence;
  if (status.persistence === "memory") return status;
  if (!status.seeded && status.total === 0) {
    return api<{ total: number }>("/api/seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "seed", count: 400 }),
    });
  }
  return status;
}

export async function fetchEmployees(params: URLSearchParams) {
  const mode = await getPersistenceMode();
  const cached = cachedWorkforceEmployees(params.get("source") ?? "");
  if (mode === "memory" && cached.length) {
    const filtered = filterEmployees(cached, {
      q: params.get("q") ?? "",
      department: params.get("department") ?? "",
      seniority: params.get("seniority") ?? "",
      source: params.get("source") ?? "",
    });
    return paginateEmployees(
      filtered,
      Math.max(1, Number(params.get("page") ?? 1)),
      Math.min(100, Math.max(10, Number(params.get("pageSize") ?? 20))),
    );
  }

  const server = await api<{
    total: number;
    page: number;
    pageSize: number;
    items: Employee[];
  }>(`/api/employees?${params}`);

  if (mode === "memory" && !server.total && readWorkforceCache().employees.length) {
    const filtered = filterEmployees(readWorkforceCache().employees, {
      q: params.get("q") ?? "",
      department: params.get("department") ?? "",
      seniority: params.get("seniority") ?? "",
      source: params.get("source") ?? "",
    });
    return paginateEmployees(
      filtered,
      Math.max(1, Number(params.get("page") ?? 1)),
      Math.min(100, Math.max(10, Number(params.get("pageSize") ?? 20))),
    );
  }

  return server;
}

export async function fetchEmployee(id: string) {
  const mode = await getPersistenceMode();
  if (mode === "memory") {
    const cached = readWorkforceCache().employees.find((employee) => employee.id === id);
    if (cached) return cached;
  }
  return api<Employee>(`/api/employees/${id}`);
}

export async function fetchStats() {
  const mode = await getPersistenceMode();
  const cache = readWorkforceCache();
  if (mode === "memory" && cache.employees.length) {
    return computeWorkforceStats(cache.employees, cache.jobs);
  }
  return api<Awaited<ReturnType<typeof computeWorkforceStats>> & { jobs: typeof cache.jobs }>("/api/stats");
}

export async function fetchTnaReport() {
  const mode = await getPersistenceMode();
  const cache = readWorkforceCache();
  if (mode === "memory" && cache.employees.length) {
    return computeTnaReport(cache.employees);
  }
  return api<Awaited<ReturnType<typeof computeTnaReport>>>("/api/tna");
}

export async function fetchGapMatrix() {
  const mode = await getPersistenceMode();
  const cache = readWorkforceCache();
  if (mode === "memory" && cache.employees.length) {
    return computeGapMatrix(cache.employees);
  }
  return api<Awaited<ReturnType<typeof computeGapMatrix>>>("/api/gap");
}

export async function fetchExtraction(source = "") {
  const params = new URLSearchParams();
  if (source) params.set("source", source);
  const response = await api<{
    asOf?: string;
    batchSize?: number;
    total: number;
    uniqueCount?: number;
    rows: Array<Employee["extraction"] & { fileName?: string; employeeId?: string }>;
    audit?: import("./types").SourceAuditEntry[];
    skipped?: { fileName: string; reason: string }[];
    persistence?: PersistenceMode;
    fromBrowserCache?: boolean;
  }>(`/api/extraction?${params}`);

  const mode = response.persistence ?? (await getPersistenceMode());
  if (mode !== "memory") return response;

  const workforce = readWorkforceCache();
  const extractionCache = readExtractionCache();
  let rows = extractionCache.rows;
  if (!rows.length) {
    rows = workforce.employees
      .filter((employee) => !source || employee.source === source)
      .map((employee) => ({
        ...employee.extraction,
        fileName: employee.fileName,
        employeeId: employee.id,
        aiReview: employee.extractionReview,
        aiReviewed: employee.extractionReview?.llmReviewed,
        fixesApplied: employee.extractionReview?.fixesApplied ?? 0,
      }));
  }

  if (!rows.length && !response.rows.length) return response;

  return {
    ...response,
    batchSize: response.batchSize ?? EXTRACTION_BATCH_SIZE,
    rows,
    total: rows.length,
    uniqueCount: rows.length,
    audit: workforce.audit.length ? workforce.audit : extractionCache.audit.length ? extractionCache.audit : response.audit ?? [],
    skipped: response.skipped ?? [],
    fromBrowserCache: true as const,
  };
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function downloadExtractionExcel(source = "") {
  const data = await fetchExtraction(source);
  if (!data.rows.length) {
    throw new Error("No extracted rows to export. Upload CVs first.");
  }

  const res = await fetch("/api/extraction/export", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      rows: data.rows,
      audit: data.audit ?? [],
      skipped: data.skipped ?? [],
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    let message = text;
    try {
      const json = JSON.parse(text) as { error?: string };
      if (json.error) message = json.error;
    } catch {
      /* plain text */
    }
    throw new Error(message || "Excel export failed.");
  }

  triggerBrowserDownload(await res.blob(), "Data Extraction Sheet.xlsx");
}

export async function clearAllData() {
  const endpoints = [
    {
      path: "/api/seed",
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      },
    },
    { path: "/api/auth/clear-data", init: { method: "POST" } },
  ] as const;

  let lastError = "Failed to clear application data.";
  for (const { path, init } of endpoints) {
    try {
      await api<{ ok: boolean; total: number }>(path, init);
      if (typeof window !== "undefined") {
        const { clearExtractionCache } = await import("./extraction-cache");
        clearExtractionCache();
        clearWorkforceCache();
        resetPersistenceModeCache();
      }
      return;
    } catch (error) {
      lastError = error instanceof Error ? error.message : lastError;
      if (!/internal server error|request failed: 5/i.test(lastError)) {
        throw error;
      }
    }
  }
  throw new Error(lastError);
}
