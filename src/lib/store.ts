import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { candidateKeys } from "./person-name";
import type { BankStrategy, Employee, SourceAuditEntry, StoreShape, UploadJob } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

const emptyStore = (): StoreShape => ({
  employees: [],
  jobs: [],
  strategy: null,
  seeded: false,
  audit: [],
});

function ensureStore() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(STORE_PATH)) {
    writeFileSync(STORE_PATH, JSON.stringify(emptyStore(), null, 2));
  }
}

export function readStore(): StoreShape {
  ensureStore();
  try {
    const data = JSON.parse(readFileSync(STORE_PATH, "utf8")) as StoreShape;
    return { ...emptyStore(), ...data, audit: data.audit ?? [] };
  } catch {
    return emptyStore();
  }
}

export function writeStore(store: StoreShape) {
  ensureStore();
  writeFileSync(STORE_PATH, JSON.stringify(store));
}

export function upsertEmployee(employee: Employee): Employee {
  upsertEmployees([employee]);
  return employee;
}

export function upsertEmployees(employees: Employee[]) {
  if (!employees.length) return;
  const store = readStore();
  const index = new Map(store.employees.map((e, i) => [e.id, i]));
  for (const employee of employees) {
    const idx = index.get(employee.id);
    if (idx !== undefined) store.employees[idx] = employee;
    else {
      store.employees.unshift(employee);
      index.set(employee.id, 0);
    }
  }
  writeStore(store);
}

export function listEmployees() {
  return readStore().employees;
}

export function getEmployee(id: string) {
  return readStore().employees.find((e) => e.id === id);
}

export function deleteEmployee(id: string) {
  const store = readStore();
  store.employees = store.employees.filter((e) => e.id !== id);
  writeStore(store);
}

export function saveJob(job: UploadJob) {
  const store = readStore();
  const idx = store.jobs.findIndex((j) => j.id === job.id);
  if (idx >= 0) store.jobs[idx] = job;
  else store.jobs.unshift(job);
  store.jobs = store.jobs.slice(0, 5000);
  writeStore(store);
  return job;
}

export function saveStrategy(strategy: BankStrategy) {
  const store = readStore();
  store.strategy = strategy;
  writeStore(store);
  return strategy;
}

export function markSeeded() {
  const store = readStore();
  store.seeded = true;
  writeStore(store);
}

export function resetStore() {
  writeStore({
    employees: [],
    jobs: [],
    strategy: null,
    seeded: true,
    audit: [],
  });
}

export function listAudit() {
  return readStore().audit ?? [];
}

export function appendAudit(entries: SourceAuditEntry[]) {
  if (!entries.length) return;
  const store = readStore();
  store.audit = [...(store.audit ?? []), ...entries];
  writeStore(store);
}

export function findEmployeeByName(name: string) {
  const key = name.trim().toLowerCase();
  return readStore().employees.find((e) => (e.extraction?.name || e.name).trim().toLowerCase() === key);
}

export function listJobs() {
  return readStore().jobs;
}

export function findDuplicateEmployee(name: string, email?: string) {
  const keys = new Set(candidateKeys(name, email));
  if (!keys.size) return undefined;
  return readStore().employees.find((employee) =>
    candidateKeys(employee.extraction?.name || employee.name, employee.email).some((key) => keys.has(key)),
  );
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}
