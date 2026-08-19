export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function ensureSeeded() {
  const status = await api<{ seeded: boolean; total: number }>("/api/seed");
  if (!status.seeded) {
    return api<{ total: number }>("/api/seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "seed", count: 400 }),
    });
  }
  return status;
}
