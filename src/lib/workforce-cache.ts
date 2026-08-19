import type { Employee, SourceAuditEntry, UploadJob } from "./types";

const CACHE_KEY = "nexus-workforce-cache";

type WorkforceCachePayload = {
  updatedAt: string;
  employees: Employee[];
  jobs: UploadJob[];
  audit: SourceAuditEntry[];
};

function readCache(): WorkforceCachePayload {
  if (typeof window === "undefined") {
    return { updatedAt: "", employees: [], jobs: [], audit: [] };
  }
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return { updatedAt: "", employees: [], jobs: [], audit: [] };
    const data = JSON.parse(raw) as WorkforceCachePayload;
    return {
      updatedAt: data.updatedAt ?? "",
      employees: data.employees ?? [],
      jobs: data.jobs ?? [],
      audit: data.audit ?? [],
    };
  } catch {
    return { updatedAt: "", employees: [], jobs: [], audit: [] };
  }
}

function writeCache(payload: WorkforceCachePayload) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
}

export function readWorkforceCache() {
  return readCache();
}

export function mergeWorkforceIntoCache(input: {
  employees?: Employee[];
  jobs?: UploadJob[];
  audit?: SourceAuditEntry[];
}) {
  const cache = readCache();
  const employeesById = new Map(cache.employees.map((employee) => [employee.id, employee]));
  for (const employee of input.employees ?? []) {
    employeesById.set(employee.id, employee);
  }

  const jobsById = new Map(cache.jobs.map((job) => [job.id, job]));
  for (const job of input.jobs ?? []) {
    jobsById.set(job.id, job);
  }

  const auditKeys = new Set(cache.audit.map((entry) => `${entry.fileName}|${entry.status}|${entry.reason ?? ""}`));
  const audit = [...cache.audit];
  for (const entry of input.audit ?? []) {
    const key = `${entry.fileName}|${entry.status}|${entry.reason ?? ""}`;
    if (auditKeys.has(key)) continue;
    auditKeys.add(key);
    audit.push(entry);
  }

  writeCache({
    updatedAt: new Date().toISOString(),
    employees: [...employeesById.values()],
    jobs: [...jobsById.values()].slice(0, 500),
    audit: audit.slice(-5000),
  });
}

export function clearWorkforceCache() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CACHE_KEY);
}

export function filterEmployees(
  employees: Employee[],
  filters: { q?: string; department?: string; seniority?: string; source?: string },
) {
  let rows = employees;
  const q = filters.q?.trim().toLowerCase();
  if (q) {
    rows = rows.filter((employee) =>
      [employee.name, employee.currentTitle, employee.department, employee.email, employee.currentEmployer]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }
  if (filters.department) rows = rows.filter((employee) => employee.department === filters.department);
  if (filters.seniority) rows = rows.filter((employee) => employee.seniority === filters.seniority);
  if (filters.source) rows = rows.filter((employee) => employee.source === filters.source);
  return rows;
}

export function paginateEmployees(employees: Employee[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize;
  return {
    total: employees.length,
    page,
    pageSize,
    items: employees.slice(start, start + pageSize),
  };
}
