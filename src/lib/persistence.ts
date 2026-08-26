import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { head, put } from "@vercel/blob";
import type { StoreShape } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");
const BLOB_PATHNAME = "nexus-tna/store.json";

export const emptyStore = (): StoreShape => ({
  employees: [],
  jobs: [],
  strategy: null,
  seeded: false,
  audit: [],
  processingBatchCounter: 0,
  fileHashes: {},
});

function blobStoreEnabled() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function readFileStore(): StoreShape {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(STORE_PATH)) {
    writeFileSync(STORE_PATH, JSON.stringify(emptyStore(), null, 2));
  }
  try {
    const data = JSON.parse(readFileSync(STORE_PATH, "utf8")) as StoreShape;
    return { ...emptyStore(), ...data, audit: data.audit ?? [] };
  } catch {
    return emptyStore();
  }
}

function writeFileStore(store: StoreShape) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(STORE_PATH, JSON.stringify(store));
}

async function readBlobStore(): Promise<StoreShape> {
  try {
    const meta = await head(BLOB_PATHNAME);
    const res = await fetch(meta.url, { cache: "no-store" });
    if (!res.ok) return emptyStore();
    const data = (await res.json()) as StoreShape;
    return { ...emptyStore(), ...data, audit: data.audit ?? [] };
  } catch {
    return emptyStore();
  }
}

async function writeBlobStore(store: StoreShape) {
  await put(BLOB_PATHNAME, JSON.stringify(store), {
    access: "public",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

export function persistenceMode(): "blob" | "file" | "memory" {
  if (blobStoreEnabled()) return "blob";
  if (process.env.VERCEL) return "memory";
  return "file";
}

declare global {
  var __nexusStore: StoreShape | undefined;
}

function memoryStore(): StoreShape {
  if (!globalThis.__nexusStore) globalThis.__nexusStore = emptyStore();
  return globalThis.__nexusStore;
}

export async function loadStore(): Promise<StoreShape> {
  if (blobStoreEnabled()) {
    const store = await readBlobStore();
    globalThis.__nexusStore = store;
    return store;
  }
  if (process.env.VERCEL) {
    return memoryStore();
  }
  const store = readFileStore();
  globalThis.__nexusStore = store;
  return store;
}

export async function saveStore(store: StoreShape): Promise<void> {
  globalThis.__nexusStore = store;
  if (blobStoreEnabled()) {
    await writeBlobStore(store);
    return;
  }
  if (process.env.VERCEL) {
    return;
  }
  writeFileStore(store);
}
