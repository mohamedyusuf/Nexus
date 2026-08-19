from __future__ import annotations

import json
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font
from openpyxl.utils import get_column_letter

HEADERS = [
    "Name",
    "Current/Most Recent Bank or Employer",
    "Department",
    "Position",
    "Total Years of Professional Experience",
    "Training Programs & Certifications",
]
WIDTHS = [32.3, 33.7, 18.1, 38.0, 32.7, 93.4]
AUDIT_HEADERS = ["Filename", "Status", "Candidate Name", "Duplicate Of", "Reason"]
SKIPPED_HEADERS = ["Filename", "Reason"]


def style_header(ws) -> None:
    for cell in ws[1]:
        cell.font = Font(name="Calibri", size=11, bold=True)
        cell.alignment = Alignment(wrap_text=True, vertical="center")


def style_body(ws, max_col: int) -> None:
    wrap = Alignment(wrap_text=True, vertical="top")
    for row in ws.iter_rows(min_row=2, max_col=max_col, max_row=ws.max_row):
        for cell in row:
            cell.alignment = wrap
            cell.font = Font(name="Calibri", size=11)


def audit_status(entry: dict) -> str:
    status = (entry.get("status") or "").lower()
    if status == "unique":
        return "Unique"
    if status == "duplicate":
        name = entry.get("duplicateOf") or entry.get("candidateName") or "Unknown"
        return f"Duplicate of {name}"
    return "Skipped"


def main() -> None:
    src = Path(sys.argv[1])
    dest = Path(sys.argv[2])
    payload = json.loads(src.read_text(encoding="utf-8"))
    rows = payload if isinstance(payload, list) else payload.get("rows") or []
    audit = [] if isinstance(payload, list) else payload.get("audit") or []
    skipped = [] if isinstance(payload, list) else payload.get("skipped") or []

    wb = Workbook()
    ws = wb.active
    ws.title = "Sample"
    ws.append(HEADERS)
    style_header(ws)

    for row in rows:
        ws.append(
            [
                row.get("name") or "N/A",
                row.get("employer") or "N/A",
                row.get("department") or "N/A",
                row.get("position") or "N/A",
                row.get("years") or "N/A",
                row.get("training") or "N/A",
            ]
        )

    for idx, width in enumerate(WIDTHS, start=1):
        ws.column_dimensions[get_column_letter(idx)].width = width
    style_body(ws, 6)

    audit_ws = wb.create_sheet("Source Audit")
    audit_ws.append(AUDIT_HEADERS)
    style_header(audit_ws)
    for entry in audit:
        audit_ws.append(
            [
                entry.get("fileName") or "N/A",
                audit_status(entry),
                entry.get("candidateName") or "",
                entry.get("duplicateOf") or "",
                entry.get("reason") or "",
            ]
        )
    for idx, width in enumerate([48, 36, 28, 28, 42], start=1):
        audit_ws.column_dimensions[get_column_letter(idx)].width = width
    style_body(audit_ws, 5)

    skipped_ws = wb.create_sheet("Skipped Files")
    skipped_ws.append(SKIPPED_HEADERS)
    style_header(skipped_ws)
    for entry in skipped:
        skipped_ws.append([entry.get("fileName") or "N/A", entry.get("reason") or "Technical error"])
    skipped_ws.column_dimensions["A"].width = 48
    skipped_ws.column_dimensions["B"].width = 62
    style_body(skipped_ws, 2)

    wb.save(dest)


if __name__ == "__main__":
    main()
