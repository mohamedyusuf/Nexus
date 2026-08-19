import { NextResponse } from "next/server";
import { listEmployees, readStore } from "@/lib/store";
import { buildStrategy } from "@/lib/strategy";

export async function GET() {
  const store = await readStore();
  const employees = await listEmployees();
  const strategy = store.strategy ?? (await buildStrategy(employees));
  return NextResponse.json(strategy);
}

export async function POST() {
  return NextResponse.json(await buildStrategy(await listEmployees()));
}
