/**
 * Export Master_Candidates_Database.xlsx from local store (no Next.js server).
 *
 * Usage:
 *   npm run export:extraction
 *   npm run export:extraction -- --output reports/Master_Candidates_Database.xlsx
 */
import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import { compileSourceAudit, skippedFromAudit, uniqueEmployeesByFirstSeen } from "../src/lib/audit";
import { extractionRowFromEmployee } from "../src/lib/cv-analysis";
import { buildExtractionWorkbook } from "../src/lib/export-extraction";
import { loadEnvLocal } from "../src/lib/load-env-local";
import { reconcileBatch } from "../src/lib/nexus-batch";
import { listAudit, listEmployees, listJobs } from "../src/lib/store";

loadEnvLocal();

const ROOT = path.resolve(import.meta.dirname, "..");

function argValue(flag: string): string | undefined {
  const eq = process.argv.find((a) => a.startsWith(`${flag}=`));
  if (eq) return eq.split("=").slice(1).join("=");
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1];
}

const outArg = argValue("--output") ?? path.join(ROOT, "reports", "Master_Candidates_Database.xlsx");
const sourceArg = argValue("--source") ?? "";

async function main() {
  let employees = await listEmployees();
  if (sourceArg) employees = employees.filter((e) => e.source === sourceArg);

  const uniqueEmployees = uniqueEmployeesByFirstSeen(employees);
  const rows = uniqueEmployees.map((employee) => extractionRowFromEmployee(employee));
  const audit = compileSourceAudit(employees, await listJobs(), await listAudit());
  const skipped = skippedFromAudit(audit);
  const batchNumber = audit.reduce((max, e) => Math.max(max, e.processingBatch ?? 0), 0);
  const reconciliation =
    audit.length > 0 ? reconcileBatch(batchNumber || 1, audit, audit.length) : undefined;

  const notReviewed = uniqueEmployees.filter((e) => e.extractionReview?.llmReviewed !== true);
  if (notReviewed.length) {
    console.warn(`Warning: ${notReviewed.length} employee(s) missing llmReviewed=true`);
  }

  const buffer = await buildExtractionWorkbook({
    rows,
    audit,
    skipped,
    batchNumber: batchNumber || undefined,
    reconciliation,
  });

  mkdirSync(path.dirname(outArg), { recursive: true });
  writeFileSync(outArg, buffer);
  console.log(`Exported ${rows.length} row(s) → ${outArg}`);
  if (reconciliation) {
    console.log(`Reconciliation: received=${reconciliation.filesReceived} reconciled=${reconciliation.reconciled}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
