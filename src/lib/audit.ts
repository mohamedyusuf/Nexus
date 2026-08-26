import { candidateKeys } from "./person-name";
import type { Employee, SourceAuditEntry, UploadJob } from "./types";

export function uniqueEmployeesByFirstSeen(employees: Employee[]): Employee[] {
  const sorted = [...employees].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const seen = new Set<string>();
  const out: Employee[] = [];
  for (const employee of sorted) {
    const keys = candidateKeys(employee.extraction?.name || employee.name, employee.email);
    if (!keys.length) {
      out.push(employee);
      continue;
    }
    if (keys.some((key) => seen.has(key))) continue;
    keys.forEach((key) => seen.add(key));
    out.push(employee);
  }
  return out;
}

export function compileSourceAudit(
  employees: Employee[],
  jobs: UploadJob[],
  stored: SourceAuditEntry[],
): SourceAuditEntry[] {
  if (stored.length) {
    const seen = new Set(stored.map((entry) => entry.fileName.toLowerCase()));
    const extra: SourceAuditEntry[] = [];
    for (const employee of employees) {
      const fileName = employee.fileName;
      if (!fileName || seen.has(fileName.toLowerCase())) continue;
      seen.add(fileName.toLowerCase());
      extra.push({
        fileName,
        status: "unique",
        candidateName: employee.extraction?.name || employee.name,
      });
    }
    return [...stored, ...extra];
  }

  const firstSeen = uniqueEmployeesByFirstSeen(employees);
  const uniqueIds = new Set(firstSeen.map((employee) => employee.id));
  const nameById = new Map(employees.map((employee) => [employee.id, employee.extraction?.name || employee.name]));
  const audit: SourceAuditEntry[] = [];
  const seenFiles = new Set<string>();

  for (const employee of employees) {
    const fileName = employee.fileName;
    if (!fileName || seenFiles.has(fileName.toLowerCase())) continue;
    seenFiles.add(fileName.toLowerCase());
    if (uniqueIds.has(employee.id)) {
      audit.push({ fileName, status: "unique", candidateName: employee.extraction?.name || employee.name });
    } else {
      const original = firstSeen.find((candidate) =>
        candidateKeys(candidate.extraction?.name || candidate.name, candidate.email).some((key) =>
          candidateKeys(employee.extraction?.name || employee.name, employee.email).includes(key),
        ),
      );
      audit.push({
        fileName,
        status: "duplicate",
        candidateName: employee.extraction?.name || employee.name,
        duplicateOf: original?.extraction?.name || original?.name,
      });
    }
  }

  for (const job of jobs) {
    if (seenFiles.has(job.fileName.toLowerCase())) continue;
    seenFiles.add(job.fileName.toLowerCase());
    if (job.status === "skipped" || job.duplicateOf) {
      audit.push({
        fileName: job.fileName,
        status: "duplicate",
        candidateName: job.candidateName || job.duplicateOf,
        duplicateOf: job.duplicateOf,
        reason: job.error,
      });
    } else if (job.status === "error") {
      audit.push({
        fileName: job.fileName,
        status: "skipped",
        reason: job.error || "Failed to read file",
      });
    } else if (job.employeeId && nameById.has(job.employeeId)) {
      audit.push({
        fileName: job.fileName,
        status: "unique",
        candidateName: nameById.get(job.employeeId),
      });
    }
  }

  return audit;
}

export function skippedFromAudit(audit: SourceAuditEntry[]): {
  fileName: string;
  reason: string;
  processingBatch?: number;
  recommendedAction?: string;
}[] {
  return audit
    .filter((entry) => entry.status === "skipped")
    .map((entry) => ({
      fileName: entry.fileName,
      reason: entry.reason || "Technical error",
      processingBatch: entry.processingBatch,
      recommendedAction: entry.notes || "Re-upload a readable PDF/DOCX or contact support",
    }));
}
