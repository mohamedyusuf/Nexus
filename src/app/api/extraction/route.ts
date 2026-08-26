import { NextResponse } from "next/server";
import { EXTRACTION_BATCH_SIZE } from "@/lib/extraction";
import { extractionRowFromEmployee } from "@/lib/cv-analysis";
import { compileSourceAudit, skippedFromAudit, uniqueEmployeesByFirstSeen } from "@/lib/audit";
import { buildExtractionWorkbook, extractionDownloadHeaders } from "@/lib/export-extraction";
import { getExtractionRunDate, type ExtractionRowWithReview } from "@/lib/extraction-shared";
import { reconcileBatch } from "@/lib/nexus-batch";
import { persistenceMode } from "@/lib/persistence";
import { listAudit, listEmployees, listJobs } from "@/lib/store";

export const runtime = "nodejs";

async function buildPayload(source: string) {
  let employees = await listEmployees();
  if (source) employees = employees.filter((employee) => employee.source === source);

  const uniqueEmployees = uniqueEmployeesByFirstSeen(employees);
  const rows: ExtractionRowWithReview[] = uniqueEmployees.map((employee) => ({
    ...extractionRowFromEmployee(employee),
    fileName: employee.fileName,
    employeeId: employee.id,
    aiReview: employee.extractionReview,
    aiReviewed: employee.extractionReview?.llmReviewed,
    fixesApplied: employee.extractionReview?.fixesApplied ?? 0,
  }));
  const audit = compileSourceAudit(employees, await listJobs(), await listAudit());
  const skipped = skippedFromAudit(audit);
  const runDate = getExtractionRunDate();
  const batchNumber = audit.reduce((max, e) => Math.max(max, e.processingBatch ?? 0), 0);
  const reconciliation =
    audit.length > 0 ? reconcileBatch(batchNumber || 1, audit, audit.length) : undefined;

  return {
    asOf: runDate.iso,
    runDateLabel: runDate.label,
    batchSize: EXTRACTION_BATCH_SIZE,
    batchNumber: batchNumber || undefined,
    reconciliation,
    total: rows.length,
    uniqueCount: rows.length,
    rows,
    audit,
    skipped,
    persistence: persistenceMode(),
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") ?? "json";
  const source = searchParams.get("source") ?? "";
  const payload = await buildPayload(source);

  if (format === "xlsx") {
    if (!payload.rows.length) {
      return NextResponse.json(
        {
          error:
            "No extraction data on server. On Vercel without Blob storage, use Download Excel on the Data Extraction page after uploading CVs.",
        },
        { status: 400 },
      );
    }

    try {
      const buffer = await buildExtractionWorkbook({
        rows: payload.rows,
        audit: payload.audit,
        skipped: payload.skipped,
        batchNumber: payload.batchNumber,
        reconciliation: payload.reconciliation,
      });
      return new NextResponse(new Uint8Array(buffer), { headers: extractionDownloadHeaders() });
    } catch (error) {
      console.error("[extraction xlsx]", error);
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Failed to export Excel file." },
        { status: 500 },
      );
    }
  }

  return NextResponse.json(payload);
}
