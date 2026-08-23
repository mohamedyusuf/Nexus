/**
 * Compare local extraction for any CV folder.
 * Usage: npx tsx scripts/compare-folder.ts 81/81
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { tmpdir } from "os";
import { unlinkSync, writeFileSync as writeTmp } from "fs";
import { buildExtraction } from "../src/lib/extraction";
import { inferPersonName, parseCvText } from "../src/lib/parser";
import { nameFromFileName } from "../src/lib/person-name";

const ROOT = path.resolve(import.meta.dirname, "..");
const folderArg = process.argv[2] ?? "77";
const FOLDER = path.isAbsolute(folderArg) ? folderArg : path.join(ROOT, folderArg);
const slug = folderArg.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "folder";
const OUT = path.join(ROOT, "reports", `folder-${slug}-compare.txt`);

async function extractText(filePath: string): Promise<string> {
  const buffer = readFileSync(filePath);
  const name = path.basename(filePath).toLowerCase();

  if (name.endsWith(".txt")) return buffer.toString("utf8");
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ buffer })).value;
  }
  if (name.endsWith(".doc")) {
    const tmp = path.join(tmpdir(), `nexus-compare-${Date.now()}.doc`);
    writeTmp(tmp, buffer);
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

function headerNameHint(text: string): string | null {
  const line = text
    .split(/\n+/)
    .map((l) => l.replace(/[\u200E\u200F\u202A-\u202E\uFEFF‏]/g, "").trim())
    .find((l) => l.length >= 5 && l.length < 80);
  if (!line) return null;
  if (/^(summary|experience|education|objective|skills|professional|work history)/i.test(line)) return null;
  return line.slice(0, 60);
}

async function main() {
  const files = readdirSync(FOLDER)
    .filter((f) => /\.(pdf|docx?|txt)$/i.test(f) && !f.startsWith("."))
    .sort((a, b) => a.localeCompare(b));

  const rows: { file: string; row: ReturnType<typeof buildExtraction>; error?: string }[] = [];
  const nameFlags: string[] = [];
  let trainingNa = 0;

  for (const file of files) {
    try {
      const text = await extractText(path.join(FOLDER, file));
      if (!text.trim()) {
        rows.push({ file, row: buildExtraction({ name: "Unknown", rawText: "" }), error: "empty text" });
        continue;
      }
      const parsed = parseCvText(text);
      const row =
        parsed.extraction ??
        buildExtraction({
          name: parsed.name,
          currentTitle: parsed.currentTitle,
          currentEmployer: parsed.currentEmployer,
          department: parsed.department,
          yearsExperience: parsed.yearsExperience,
          certifications: parsed.certifications,
          rawText: text,
        });
      rows.push({ file, row });

      const header = headerNameHint(text);
      const fileHint = nameFromFileName(file);
      const inferred = inferPersonName(text);
      if (header && !overlap(row.name, header) && !overlap(row.name, inferred)) {
        nameFlags.push(`${file}: code="${row.name}" | header≈"${header}"`);
      } else if (fileHint && !overlap(row.name, fileHint)) {
        nameFlags.push(`${file}: code="${row.name}" | filename≈"${fileHint}"`);
      }
      if (/^n\/a$/i.test(row.training.trim())) trainingNa++;
    } catch (e) {
      rows.push({
        file,
        row: buildExtraction({ name: "Unknown", rawText: "" }),
        error: e instanceof Error ? e.message : "parse error",
      });
    }
  }

  function overlap(a: string, b: string) {
    const na = a.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const nb = b.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!na || !nb) return false;
    return na.includes(nb) || nb.includes(na) || na.split(" ").filter((w) => w.length > 2 && nb.includes(w)).length >= 2;
  }

  const parsed = rows.filter((r) => !r.error).length;
  const errors = rows.filter((r) => r.error);

  const lines: string[] = [
    "=".repeat(72),
    `FOLDER ${folderArg} COMPARISON — ${parsed} parsed, ${errors.length} errors, ${files.length} files`,
    "=".repeat(72),
    "",
    "## SUMMARY TABLE",
    "",
    "File | Name | Employer | Dept | Years | Training",
    "-".repeat(120),
    ...rows.map(({ file, row, error }) => {
      if (error) return `${file.slice(0, 18).padEnd(18)} | ERROR: ${error}`;
      return [
        file.slice(0, 18).padEnd(18),
        row.name.slice(0, 18).padEnd(18),
        row.employer.slice(0, 18).padEnd(18),
        row.department.slice(0, 18).padEnd(18),
        row.years.slice(0, 18).padEnd(18),
        row.training.slice(0, 40),
      ].join(" | ");
    }),
    "",
    "## STATS",
    `Names flagged: ${nameFlags.length}/${parsed}`,
    `Training N/A: ${trainingNa}/${parsed}`,
    "",
    "## NAME FLAGS",
    ...nameFlags.map((f) => ` - ${f}`),
    "",
    "## ERRORS",
    ...errors.map(({ file, error }) => ` - ${file} ${error}`),
  ];

  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, lines.join("\n"));
  console.log(lines.slice(0, 20).join("\n"));
  console.log(`\n... wrote ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
