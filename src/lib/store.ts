import { candidateKeys } from "./person-name";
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
  const empty = {
    employees: [],
    jobs: [],
    strategy: null,
    seeded: true,
    audit: [],
  };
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

export async function findDuplicateEmployee(name: string, email?: string) {
  const keys = new Set(candidateKeys(name, email));
  if (!keys.size) return undefined;
  return (await readStore()).employees.find((employee) =>
    candidateKeys(employee.extraction?.name || employee.name, employee.email).some((key) => keys.has(key)),
  );
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}
