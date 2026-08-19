import ExcelJS from "exceljs";
import { EXTRACTION_HEADERS } from "./extraction";
import type { ExtractionRow } from "./extraction";
import type { SourceAuditEntry } from "./types";

export type ExtractionExportPayload = {
  rows: ExtractionRow[];
  audit?: SourceAuditEntry[];
  skipped?: { fileName: string; reason: string }[];
};

const SAMPLE_WIDTHS = [32.3, 33.7, 18.1, 38.0, 32.7, 93.4];

function auditStatus(entry: SourceAuditEntry) {
  if (entry.status === "unique") return "Unique";
  if (entry.status === "duplicate") {
    return `Duplicate of ${entry.duplicateOf || entry.candidateName || "Unknown"}`;
  }
  return `Skipped${entry.reason ? ` — ${entry.reason}` : ""}`;
}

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
  const sample = workbook.addWorksheet("Sample");
  sample.addRow([...EXTRACTION_HEADERS]);
  styleHeader(sample.getRow(1));

  for (const row of payload.rows) {
    sample.addRow([
      row.name || "N/A",
      row.employer || "N/A",
      row.department || "N/A",
      row.position || "N/A",
      row.years || "N/A",
      row.training || "N/A",
    ]);
  }

  SAMPLE_WIDTHS.forEach((width, index) => {
    sample.getColumn(index + 1).width = width;
  });
  styleBody(sample, 6);

  const auditSheet = workbook.addWorksheet("Source Audit");
  auditSheet.addRow(["Filename", "Status", "Candidate Name", "Duplicate Of", "Reason"]);
  styleHeader(auditSheet.getRow(1));
  for (const entry of payload.audit ?? []) {
    auditSheet.addRow([
      entry.fileName || "N/A",
      auditStatus(entry),
      entry.candidateName || "",
      entry.duplicateOf || "",
      entry.reason || "",
    ]);
  }
  [48, 36, 28, 28, 42].forEach((width, index) => {
    auditSheet.getColumn(index + 1).width = width;
  });
  styleBody(auditSheet, 5);

  const skippedSheet = workbook.addWorksheet("Skipped Files");
  skippedSheet.addRow(["Filename", "Reason"]);
  styleHeader(skippedSheet.getRow(1));
  for (const entry of payload.skipped ?? []) {
    skippedSheet.addRow([entry.fileName || "N/A", entry.reason || "Technical error"]);
  }
  skippedSheet.getColumn(1).width = 48;
  skippedSheet.getColumn(2).width = 62;
  styleBody(skippedSheet, 2);

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function extractionDownloadHeaders() {
  return {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": 'attachment; filename="Data Extraction Sheet.xlsx"',
  };
}
