/** Vercel serverless request body limit is ~4.5 MB — stay under 4 MB. */
export const MAX_UPLOAD_PAYLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_SINGLE_FILE_BYTES = 4 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Pack files into upload requests that fit within the payload limit (1 file per request when large). */
export function chunkFilesForUpload(files: File[], maxBytes = MAX_UPLOAD_PAYLOAD_BYTES): File[][] {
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

    if (current.length && size + file.size > maxBytes) {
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
