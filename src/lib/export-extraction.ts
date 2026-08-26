import ExcelJS from "exceljs";
import { EXTRACTION_HEADERS } from "./extraction";
import type { ExtractionRow } from "./extraction";
import { exportCellValue } from "./nexus-field-values";
import { auditStatusLabel } from "./nexus-batch";
import type { SourceAuditEntry } from "./types";

export type ExtractionExportPayload = {
  rows: ExtractionRow[];
  audit?: SourceAuditEntry[];
  skipped?: { fileName: string; reason: string; processingBatch?: number; recommendedAction?: string }[];
  batchNumber?: number;
  reconciliation?: {
    filesReceived: number;
    uniqueProcessed: number;
    duplicates: number;
    skippedOrError: number;
    reconciled: boolean;
  };
};

const COLUMN_WIDTHS = [32.3, 33.7, 18.1, 38.0, 12.0, 93.4];

function styleHeader(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 11, bold: true };
    cell.alignment = { wrapText: true, vertical: "middle" };
  });
}

function styleBody(sheet: ExcelJS.Worksheet, maxCol: number) {
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    for (let col = 1; col <= maxCol; col += 1) {
      const cell = row.getCell(col);
      cell.font = { name: "Calibri", size: 11 };
      cell.alignment = { wrapText: true, vertical: "top" };
    }
  });
}

export async function buildExtractionWorkbook(payload: ExtractionExportPayload): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "NEXUS TNA";
  workbook.created = new Date();

  const candidates = workbook.addWorksheet("Candidates");
  candidates.addRow([...EXTRACTION_HEADERS]);
  styleHeader(candidates.getRow(1));

  for (const row of payload.rows) {
    candidates.addRow([
      exportCellValue(row.name),
      exportCellValue(row.employer),
      exportCellValue(row.department),
      exportCellValue(row.position),
      row.years?.trim() ? row.years.trim() : exportCellValue(row.years),
      exportCellValue(row.training),
    ]);
  }

  COLUMN_WIDTHS.forEach((width, index) => {
    candidates.getColumn(index + 1).width = width;
  });
  styleBody(candidates, 6);

  const auditSheet = workbook.addWorksheet("Source Audit");
  auditSheet.addRow(["Filename", "Candidate Name", "Status", "Duplicate Of", "Processing Batch", "Notes"]);
  styleHeader(auditSheet.getRow(1));
  for (const entry of payload.audit ?? []) {
    auditSheet.addRow([
      exportCellValue(entry.fileName),
      exportCellValue(entry.candidateName),
      auditStatusLabel(entry),
      entry.duplicateOf ?? "",
      entry.processingBatch ?? payload.batchNumber ?? "",
      entry.notes ?? entry.reason ?? "",
    ]);
  }
  [48, 28, 18, 28, 16, 42].forEach((width, index) => {
    auditSheet.getColumn(index + 1).width = width;
  });
  styleBody(auditSheet, 6);

  const skippedSheet = workbook.addWorksheet("Skipped Files");
  skippedSheet.addRow(["Filename", "Reason", "Processing Batch", "Recommended Action"]);
  styleHeader(skippedSheet.getRow(1));
  for (const entry of payload.skipped ?? []) {
    skippedSheet.addRow([
      exportCellValue(entry.fileName),
      entry.reason || "Technical parsing error",
      entry.processingBatch ?? payload.batchNumber ?? "",
      entry.recommendedAction ?? "Re-upload a readable PDF/DOCX or contact support",
    ]);
  }
  [48, 52, 16, 42].forEach((width, index) => {
    skippedSheet.getColumn(index + 1).width = width;
  });
  styleBody(skippedSheet, 4);

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function extractionDownloadHeaders() {
  return {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": 'attachment; filename="Master_Candidates_Database.xlsx"',
  };
}
