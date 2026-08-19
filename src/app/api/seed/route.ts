import { NextResponse } from "next/server";
import { expandWorkforce, seedPlatform } from "@/lib/seed";
import { listEmployees, readStore, resetStore } from "@/lib/store";
import { buildStrategy } from "@/lib/strategy";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    action?: "seed" | "expand" | "reset";
    count?: number;
  };

  if (body.action === "reset") {
    resetStore();
    return NextResponse.json({ ok: true, total: 0 });
  }

  if (body.action === "expand") {
    const result = expandWorkforce(body.count ?? 3000);
    return NextResponse.json(result);
  }

  const store = readStore();
  if (!store.seeded) {
    const result = seedPlatform(body.count ?? 400);
    return NextResponse.json(result);
  }

  buildStrategy(listEmployees());
  return NextResponse.json({
    addedKnown: 0,
    addedDemo: 0,
    total: store.employees.length,
  });
}

export async function GET() {
  const store = readStore();
  return NextResponse.json({
    seeded: store.seeded,
    total: store.employees.length,
  });
}
