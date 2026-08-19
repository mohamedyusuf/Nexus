import { NextResponse } from "next/server";
import { execFileSync } from "child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { EXTRACTION_BATCH_SIZE } from "@/lib/extraction";
import { extractionRowFromEmployee } from "@/lib/cv-analysis";
import { compileSourceAudit, skippedFromAudit, uniqueEmployeesByFirstSeen } from "@/lib/audit";
import { persistenceMode } from "@/lib/persistence";
import { listAudit, listEmployees, listJobs } from "@/lib/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") ?? "json";
  const source = searchParams.get("source") ?? "";
  let employees = await listEmployees();
  if (source) employees = employees.filter((e) => e.source === source);

  const uniqueEmployees = uniqueEmployeesByFirstSeen(employees);
  const rows = uniqueEmployees.map((emp) => extractionRowFromEmployee(emp));
  const audit = compileSourceAudit(employees, await listJobs(), await listAudit());
  const skipped = skippedFromAudit(audit);
  const payload = {
    asOf: "2026-07-09",
    batchSize: EXTRACTION_BATCH_SIZE,
    total: rows.length,
    uniqueCount: rows.length,
    rows,
    audit,
    skipped,
    persistence: persistenceMode(),
  };

  if (format === "xlsx") {
    const dir = mkdtempSync(path.join(tmpdir(), "nexus-extract-"));
    const jsonPath = path.join(dir, "rows.json");
    const xlsxPath = path.join(dir, "Data Extraction Sheet.xlsx");
    writeFileSync(jsonPath, JSON.stringify(payload));
    execFileSync("python3", [path.join(process.cwd(), "scripts/export_extraction.py"), jsonPath, xlsxPath]);
    const buf = readFileSync(xlsxPath);
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="Data Extraction Sheet.xlsx"',
      },
    });
  }

  return NextResponse.json(payload);
}
