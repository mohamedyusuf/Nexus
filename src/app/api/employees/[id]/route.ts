import { NextResponse } from "next/server";
import { refreshEmployeeAnalysis } from "@/lib/cv-analysis";
import { deleteEmployee, getEmployee } from "@/lib/store";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const employee = await getEmployee(id);
  if (!employee) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(refreshEmployeeAnalysis(employee));
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await deleteEmployee(id);
  return NextResponse.json({ ok: true });
}
