/** Shared text extraction for batch CLI scripts. */
import { readFileSync, unlinkSync, writeFileSync } from "fs";
import { spawnSync } from "child_process";
import { tmpdir } from "os";
import path from "path";

export async function extractTextFromPath(filePath: string): Promise<string> {
  const buffer = readFileSync(filePath);
  const name = path.basename(filePath).toLowerCase();

  if (name.endsWith(".txt")) return buffer.toString("utf8");
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ buffer })).value;
  }
  if (name.endsWith(".doc")) {
    const tmp = path.join(tmpdir(), `nexus-batch-${Date.now()}.doc`);
    writeFileSync(tmp, buffer);
    try {
      const converted = spawnSync("textutil", ["-convert", "txt", "-stdout", tmp], { encoding: "utf8" });
      if (converted.status === 0 && converted.stdout.trim()) return converted.stdout;
    } finally {
      try {
        unlinkSync(tmp);
      } catch {
        /* ignore */
      }
    }
    return "";
  }
  if (name.endsWith(".pdf")) {
    const { extractText } = await import("unpdf");
    const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
    return text;
  }
  return "";
}
