import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isValidSession, SESSION_COOKIE } from "@/lib/auth";
import { persistenceMode } from "@/lib/persistence";
import { expandWorkforce, seedPlatform } from "@/lib/seed";
import { listEmployees, readStore, resetStore } from "@/lib/store";
import { buildStrategy } from "@/lib/strategy";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    action?: "seed" | "expand" | "reset";
    count?: number;
  };

  if (body.action === "reset") {
    try {
      const jar = await cookies();
      if (!isValidSession(jar.get(SESSION_COOKIE)?.value)) {
        return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
      }
      await resetStore();
      return NextResponse.json({ ok: true, total: 0 });
    } catch (error) {
      console.error("[seed reset]", error);
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Failed to clear application data." },
        { status: 500 },
      );
    }
  }

  if (body.action === "expand") {
    const result = await expandWorkforce(body.count ?? 3000);
    return NextResponse.json(result);
  }

  const store = await readStore();
  if (!store.seeded) {
    const result = await seedPlatform(body.count ?? 400);
    return NextResponse.json(result);
  }

  await buildStrategy(await listEmployees());
  return NextResponse.json({
    addedKnown: 0,
    addedDemo: 0,
    total: store.employees.length,
  });
}

export async function GET() {
  const store = await readStore();
  return NextResponse.json({
    seeded: store.seeded,
    total: store.employees.length,
    persistence: persistenceMode(),
  });
}
