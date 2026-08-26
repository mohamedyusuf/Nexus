import path from "path";
import { candidateKeys } from "./person-name";
import { isMissingField } from "./nexus-field-values";
import { emptyStore, loadStore, saveStore } from "./persistence";
import type { BankStrategy, Employee, SourceAuditEntry, StoreShape, UploadJob } from "./types";

export { emptyStore };

export async function readStore(): Promise<StoreShape> {
  return loadStore();
}

export async function writeStore(store: StoreShape) {
  await saveStore(store);
}

export async function upsertEmployee(employee: Employee): Promise<Employee> {
  await upsertEmployees([employee]);
  return employee;
}

export async function upsertEmployees(employees: Employee[]) {
  if (!employees.length) return;
  const store = await readStore();
  const index = new Map(store.employees.map((e, i) => [e.id, i]));
  for (const employee of employees) {
    const idx = index.get(employee.id);
    if (idx !== undefined) store.employees[idx] = employee;
    else {
      store.employees.unshift(employee);
      index.set(employee.id, 0);
    }
  }
  if (employees.length) store.seeded = true;
  await writeStore(store);
}

export async function listEmployees() {
  return (await readStore()).employees;
}

export async function getEmployee(id: string) {
  return (await readStore()).employees.find((e) => e.id === id);
}

export async function deleteEmployee(id: string) {
  const store = await readStore();
  store.employees = store.employees.filter((e) => e.id !== id);
  await writeStore(store);
}

export async function saveJob(job: UploadJob) {
  const store = await readStore();
  const idx = store.jobs.findIndex((j) => j.id === job.id);
  if (idx >= 0) store.jobs[idx] = job;
  else store.jobs.unshift(job);
  store.jobs = store.jobs.slice(0, 5000);
  await writeStore(store);
  return job;
}

export async function saveStrategy(strategy: BankStrategy) {
  const store = await readStore();
  store.strategy = strategy;
  await writeStore(store);
  return strategy;
}

export async function markSeeded() {
  const store = await readStore();
  store.seeded = true;
  await writeStore(store);
}

export async function resetStore() {
  const empty = { ...emptyStore(), seeded: true };
  globalThis.__nexusStore = empty;
  await writeStore(empty);
}

export async function listAudit() {
  return (await readStore()).audit ?? [];
}

export async function appendAudit(entries: SourceAuditEntry[]) {
  if (!entries.length) return;
  const store = await readStore();
  store.audit = [...(store.audit ?? []), ...entries];
  await writeStore(store);
}

export async function findEmployeeByName(name: string) {
  const key = name.trim().toLowerCase();
  return (await readStore()).employees.find((e) => (e.extraction?.name || e.name).trim().toLowerCase() === key);
}

export async function listJobs() {
  return (await readStore()).jobs;
}

export async function findEmployeeByFileName(fileName: string) {
  const base = path.basename(fileName).toLowerCase();
  return (await readStore()).employees.find((e) => e.fileName?.toLowerCase() === base);
}

/** True when this file was fully processed with successful AI review (for --resume). */
export async function isFileAiComplete(fileName: string, fileHash?: string): Promise<boolean> {
  const store = await readStore();
  const base = path.basename(fileName).toLowerCase();
  if (
    store.employees.some(
      (e) => e.fileName?.toLowerCase() === base && e.extractionReview?.llmReviewed === true,
    )
  ) {
    return true;
  }
  if (fileHash && store.fileHashes) {
    const priorName = Object.entries(store.fileHashes).find(([, h]) => h === fileHash)?.[0];
    if (priorName) {
      const priorBase = path.basename(priorName).toLowerCase();
      return store.employees.some(
        (e) => e.fileName?.toLowerCase() === priorBase && e.extractionReview?.llmReviewed === true,
      );
    }
  }
  return false;
}

export async function findDuplicateEmployee(name: string, email?: string) {
  const keys = new Set(candidateKeys(name, email));
  if (!keys.size) return undefined;
  return (await readStore()).employees.find((employee) =>
    candidateKeys(employee.extraction?.name || employee.name, employee.email).some((key) => keys.has(key)),
  );
}

export async function getNextProcessingBatch(): Promise<number> {
  const store = await readStore();
  const next = (store.processingBatchCounter ?? 0) + 1;
  store.processingBatchCounter = next;
  await writeStore(store);
  return next;
}

export async function registerFileHash(fileName: string, hash: string): Promise<{ duplicate: boolean; priorFile?: string }> {
  const store = await readStore();
  store.fileHashes = store.fileHashes ?? {};
  const prior = Object.entries(store.fileHashes).find(([, h]) => h === hash);
  if (prior && prior[0].toLowerCase() !== fileName.toLowerCase()) {
    return { duplicate: true, priorFile: prior[0] };
  }
  store.fileHashes[fileName] = hash;
  await writeStore(store);
  return { duplicate: false };
}

/** Enrich existing candidate from a newer duplicate CV (v3 Updated Candidate). */
export function mergeEmployeeFromCv(existing: Employee, incoming: Employee): Employee {
  const now = new Date().toISOString();
  const ext = { ...existing.extraction };
  const fields: (keyof typeof ext)[] = ["name", "employer", "department", "position", "years", "training"];
  for (const field of fields) {
    const cur = ext[field]?.trim() ?? "";
    const neu = incoming.extraction[field]?.trim() ?? "";
    if (isMissingField(cur) && !isMissingField(neu)) ext[field] = neu;
    else if (!isMissingField(neu) && neu.length > cur.length) ext[field] = neu;
  }
  return {
    ...existing,
    extraction: ext,
    extractionReview: incoming.extractionReview ?? existing.extractionReview,
    currentTitle: isMissingField(ext.position) ? existing.currentTitle : ext.position,
    currentEmployer: isMissingField(ext.employer) ? existing.currentEmployer : ext.employer,
    rawText: incoming.rawText.length > existing.rawText.length ? incoming.rawText : existing.rawText,
    updatedAt: now,
  };
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}
