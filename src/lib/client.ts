export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (!res.ok) {
    const text = await res.text();
    let message = text;
    try {
      const json = JSON.parse(text) as { error?: string };
      if (json.error) message = json.error;
    } catch {
      /* plain text response */
    }
    if (res.status === 413 && !/vercel|too large/i.test(message)) {
      message = "File too large for Vercel — upload one CV at a time (max ~4 MB per request).";
    }
    throw new Error(message || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function ensureSeeded() {
  const status = await api<{ seeded: boolean; total: number }>("/api/seed");
  if (!status.seeded && status.total === 0) {
    return api<{ total: number }>("/api/seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "seed", count: 400 }),
    });
  }
  return status;
}

export async function clearAllData() {
  const endpoints = [
    { path: "/api/seed", init: { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reset" }) } },
    { path: "/api/auth/clear-data", init: { method: "POST" } },
  ] as const;

  let lastError = "Failed to clear application data.";
  for (const { path, init } of endpoints) {
    try {
      await api<{ ok: boolean; total: number }>(path, init);
      if (typeof window !== "undefined") {
        const { clearExtractionCache } = await import("./extraction-cache");
        clearExtractionCache();
      }
      return;
    } catch (error) {
      lastError = error instanceof Error ? error.message : lastError;
      if (!/internal server error|request failed: 5/i.test(lastError)) {
        throw error;
      }
    }
  }
  throw new Error(lastError);
}
