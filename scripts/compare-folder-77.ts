import { readFileSync, readdirSync } from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { tmpdir } from "os";
import { unlinkSync, writeFileSync } from "fs";
import { buildExtraction } from "../src/lib/extraction";
import { inferPersonName, parseCvText } from "../src/lib/parser";
import { nameFromFileName } from "../src/lib/person-name";
import type { ExtractionRow } from "../src/lib/extraction";

const ROOT = path.resolve(import.meta.dirname, "..");
const FOLDER = path.join(ROOT, "77");
const STORE_PATH = path.join(ROOT, "data/store.json");

const SKIP = new Set([".ds_store"]);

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

function headerNameHint(text: string): string | null {
  const line = text
    .split(/\n+/)
    .map((l) => l.replace(/[\u200E\u200F\u202A-\u202E\uFEFF‏]/g, "").trim())
    .find((l) => l.length >= 5 && l.length < 80);
  if (!line) return null;
  if (/^(summary|experience|education|objective|skills|professional|work history)/i.test(line)) return null;
  return line.slice(0, 60);
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function same(a: string, b: string) {
  return norm(a) === norm(b);
}

function overlap(a: string, b: string) {
  const na = norm(a);
  const nb = norm(b);
  return na.includes(nb) || nb.includes(na) || na.split(" ").filter((w) => w.length > 2 && nb.includes(w)).length >= 2;
}

interface StoreEmp {
  fileName?: string;
  name: string;
  rawText?: string;
  currentTitle?: string;
  currentEmployer?: string;
  department?: string;
  yearsExperience?: number;
  certifications?: string[];
  extraction?: ExtractionRow;
}

function rowFromParse(text: string, fileName: string): ExtractionRow {
  const parsed = parseCvText(text, fileName);
  return parsed.extraction!;
}

function rowFromStore(emp: StoreEmp): ExtractionRow | null {
  if (emp.extraction) return emp.extraction;
  return null;
}

function storeRowRebuilt(emp: StoreEmp): ExtractionRow {
  const fileName = emp.fileName?.split("/").pop();
  const resolvedName = inferPersonName(emp.rawText ?? "", fileName);
  return buildExtraction({
    name: resolvedName,
    currentTitle: emp.currentTitle,
    currentEmployer: emp.currentEmployer,
    department: emp.department,
    yearsExperience: emp.yearsExperience,
    certifications: emp.certifications,
    rawText: emp.rawText,
    fileName: emp.fileName,
  });
}

async function main() {
  const store = JSON.parse(readFileSync(STORE_PATH, "utf8")) as { employees: (StoreEmp & { rawText?: string; currentTitle?: string; currentEmployer?: string; department?: string; yearsExperience?: number; certifications?: string[] })[] };
  const storeByFile = new Map<string, (typeof store.employees)[0]>();
  for (const emp of store.employees) {
    const base = emp.fileName?.split("/").pop();
    if (base) storeByFile.set(base.toLowerCase(), emp);
  }

  const files = readdirSync(FOLDER)
    .filter((f) => !SKIP.has(f.toLowerCase()) && !f.startsWith("."))
    .sort((a, b) => a.localeCompare(b));

  type Row = {
    file: string;
    fresh: ExtractionRow;
    storeSaved: ExtractionRow | null;
    storeRebuilt: ExtractionRow | null;
    hint: string | null;
    fileNameGuess: string | null;
    textLen: number;
  };

  const results: Row[] = [];
  const errors: { file: string; error: string }[] = [];

  for (const file of files) {
    const filePath = path.join(FOLDER, file);
    try {
      const text = await extractText(filePath);
      if (!text.trim()) {
        errors.push({ file, error: "empty text" });
        continue;
      }
      const fresh = rowFromParse(text, file);
      const emp = storeByFile.get(file.toLowerCase());
      results.push({
        file,
        fresh,
        storeSaved: emp ? rowFromStore(emp) : null,
        storeRebuilt: emp ? storeRowRebuilt(emp) : null,
        hint: headerNameHint(text),
        fileNameGuess: nameFromFileName(file),
        textLen: text.length,
      });
    } catch (e) {
      errors.push({ file, error: e instanceof Error ? e.message : String(e) });
    }
  }

  const nameIssues: string[] = [];
  const employerIssues: string[] = [];
  const trainingIssues: string[] = [];
  const storeVsFresh: string[] = [];

  for (const r of results) {
    const { fresh, storeSaved, storeRebuilt, file, hint, fileNameGuess } = r;

    const expected = hint && !/^(summary|experience|education|objective)/i.test(hint) ? hint : fileNameGuess;
    if (expected && !overlap(fresh.name, expected) && !overlap(fresh.name, fileNameGuess ?? "")) {
      nameIssues.push(`${file}: code="${fresh.name}" | header/filename≈"${expected}"`);
    }

    if (fresh.employer === "N/A") employerIssues.push(`${file}: employer N/A`);
    if (fresh.training === "N/A") trainingIssues.push(`${file}: training N/A`);

    if (storeSaved && !same(fresh.name, storeSaved.name)) {
      storeVsFresh.push(`${file} NAME: store="${storeSaved.name}" → fresh="${fresh.name}"`);
    }
    if (storeRebuilt && !same(fresh.name, storeRebuilt.name)) {
      storeVsFresh.push(`${file} NAME (rebuilt≠disk): rebuilt="${storeRebuilt.name}" fresh="${fresh.name}"`);
    }
    if (storeSaved && storeSaved.training !== fresh.training) {
      if (storeSaved.training === "N/A" && fresh.training !== "N/A") {
        storeVsFresh.push(`${file} TRAINING improved: "${fresh.training.slice(0, 80)}..."`);
      } else if (storeSaved.training !== "N/A" && fresh.training === "N/A") {
        storeVsFresh.push(`${file} TRAINING lost: was "${storeSaved.training.slice(0, 80)}..."`);
      }
    }
  }

  console.log("=".repeat(72));
  console.log(`FOLDER 77 COMPARISON — ${results.length} parsed, ${errors.length} errors, ${files.length} files`);
  console.log("=".repeat(72));

  console.log("\n## SUMMARY TABLE (fresh code parse)\n");
  console.log(
    ["File", "Name", "Employer", "Dept", "Years", "Training"].map((h) => h.padEnd(18).slice(0, 18)).join(" | "),
  );
  console.log("-".repeat(120));
  for (const r of results) {
    const t = r.fresh.training.length > 40 ? r.fresh.training.slice(0, 37) + "..." : r.fresh.training;
    console.log(
      [
        r.file.slice(0, 18),
        r.fresh.name.slice(0, 18),
        r.fresh.employer.slice(0, 18),
        r.fresh.department.slice(0, 18),
        r.fresh.years.slice(0, 18),
        t.slice(0, 18),
      ].join(" | "),
    );
  }

  console.log("\n## STATS");
  console.log(`Names flagged vs header/filename: ${nameIssues.length}/${results.length}`);
  console.log(`Employer N/A: ${employerIssues.length}/${results.length}`);
  console.log(`Training N/A: ${trainingIssues.length}/${results.length}`);
  console.log(`Store vs fresh diffs: ${storeVsFresh.length}`);

  if (nameIssues.length) {
    console.log("\n## NAME FLAGS (manual review)");
    nameIssues.forEach((l) => console.log(" -", l));
  }

  if (storeVsFresh.length) {
    console.log("\n## STORE vs FRESH CODE");
    storeVsFresh.forEach((l) => console.log(" -", l));
  }

  if (errors.length) {
    console.log("\n## ERRORS");
    errors.forEach((e) => console.log(" -", e.file, e.error));
  }

  const notInStore = results.filter((r) => !storeByFile.has(r.file.toLowerCase())).map((r) => r.file);
  if (notInStore.length) {
    console.log(`\n## NOT IN store.json (${notInStore.length}):`);
    notInStore.forEach((f) => console.log(" -", f));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
