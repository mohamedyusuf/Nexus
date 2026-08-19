import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isValidSession, SESSION_COOKIE } from "@/lib/auth";
import { resetStore } from "@/lib/store";

export async function POST() {
  try {
    const jar = await cookies();
    const session = jar.get(SESSION_COOKIE)?.value;

    if (!isValidSession(session)) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    await resetStore();
    return NextResponse.json({ ok: true, total: 0 });
  } catch (error) {
    console.error("[clear-data]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to clear application data." },
      { status: 500 },
    );
  }
}
