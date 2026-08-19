import { NextResponse } from "next/server";
import { listEmployees, readStore } from "@/lib/store";
import { buildStrategy } from "@/lib/strategy";

export async function GET() {
  const store = readStore();
  const strategy = store.strategy ?? buildStrategy(listEmployees());
  return NextResponse.json(strategy);
}

export async function POST() {
  return NextResponse.json(buildStrategy(listEmployees()));
}
