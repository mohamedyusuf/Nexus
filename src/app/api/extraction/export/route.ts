import { NextResponse } from "next/server";
import type { ExtractionExportPayload } from "@/lib/export-extraction";
import { buildExtractionWorkbook, extractionDownloadHeaders } from "@/lib/export-extraction";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ExtractionExportPayload;
    const rows = body.rows ?? [];
    if (!rows.length) {
      return NextResponse.json({ error: "No extraction rows to export." }, { status: 400 });
    }

    const buffer = await buildExtractionWorkbook({
      rows,
      audit: body.audit ?? [],
      skipped: body.skipped ?? [],
    });

    return new NextResponse(new Uint8Array(buffer), { headers: extractionDownloadHeaders() });
  } catch (error) {
    console.error("[extraction export]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to export Excel file." },
      { status: 500 },
    );
  }
}
