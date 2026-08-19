/** Vercel serverless request body limit is ~4.5 MB — stay under 4 MB. */
export const VERCEL_MAX_UPLOAD_PAYLOAD_BYTES = 4 * 1024 * 1024;
export const VERCEL_MAX_SINGLE_FILE_BYTES = 4 * 1024 * 1024;

/** Local dev allows larger folder uploads. */
export const LOCAL_MAX_UPLOAD_PAYLOAD_BYTES = 50 * 1024 * 1024;
export const LOCAL_MAX_SINGLE_FILE_BYTES = 25 * 1024 * 1024;
export const LOCAL_MAX_BATCH = 50;

export function isServerlessUpload() {
  return Boolean(process.env.VERCEL);
}

export function uploadLimits() {
  if (isServerlessUpload()) {
    return {
      serverless: true,
      maxBatch: 1,
      maxPayloadBytes: VERCEL_MAX_UPLOAD_PAYLOAD_BYTES,
      maxSingleFileBytes: VERCEL_MAX_SINGLE_FILE_BYTES,
    };
  }
  return {
    serverless: false,
    maxBatch: LOCAL_MAX_BATCH,
    maxPayloadBytes: LOCAL_MAX_UPLOAD_PAYLOAD_BYTES,
    maxSingleFileBytes: LOCAL_MAX_SINGLE_FILE_BYTES,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Pack files into upload requests that fit within the payload and batch limits. */
export function chunkFilesForUpload(
  files: File[],
  maxBytes = VERCEL_MAX_UPLOAD_PAYLOAD_BYTES,
  maxBatch = 1,
): File[][] {
  if (maxBatch <= 1) {
    return files.map((file) => [file]);
  }

  const chunks: File[][] = [];
  let current: File[] = [];
  let size = 0;

  for (const file of files) {
    if (file.size > maxBytes) {
      if (current.length) {
        chunks.push(current);
        current = [];
        size = 0;
      }
      chunks.push([file]);
      continue;
    }

    if (
      (current.length && size + file.size > maxBytes) ||
      (current.length >= maxBatch)
    ) {
      chunks.push(current);
      current = [];
      size = 0;
    }

    current.push(file);
    size += file.size;
  }

  if (current.length) chunks.push(current);
  return chunks;
}

export function totalFileBytes(files: File[]): number {
  return files.reduce((sum, file) => sum + file.size, 0);
}
