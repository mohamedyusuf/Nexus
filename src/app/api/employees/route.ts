import { NextResponse } from "next/server";
import { listEmployees } from "@/lib/store";
import { DEPARTMENTS, SENIORITIES } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").toLowerCase();
  const department = searchParams.get("department") ?? "";
  const seniority = searchParams.get("seniority") ?? "";
  const source = searchParams.get("source") ?? "";
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.min(100, Math.max(10, Number(searchParams.get("pageSize") ?? 20)));

  let rows = await listEmployees();
  if (q) {
    rows = rows.filter((e) =>
      [e.name, e.currentTitle, e.department, e.email, e.currentEmployer]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }
  if (department && DEPARTMENTS.includes(department as (typeof DEPARTMENTS)[number])) {
    rows = rows.filter((e) => e.department === department);
  }
  if (seniority && SENIORITIES.includes(seniority as (typeof SENIORITIES)[number])) {
    rows = rows.filter((e) => e.seniority === seniority);
  }
  if (source) rows = rows.filter((e) => e.source === source);

  const start = (page - 1) * pageSize;
  return NextResponse.json({
    total: rows.length,
    page,
    pageSize,
    items: rows.slice(start, start + pageSize),
  });
}
