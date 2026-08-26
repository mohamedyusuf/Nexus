/**
 * Nexus v3 deterministic regression harness (no OpenRouter required).
 *
 * Usage:
 *   npm run regression:v3
 *   npm run regression:v3 -- --folder 77 --limit 10
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { tmpdir } from "os";
import { unlinkSync, writeFileSync as writeTmp } from "fs";
import { analyzeCvFromText } from "../src/lib/cv-analysis";
import { EXTRACTION_HEADERS } from "../src/lib/extraction";
import { getExtractionRunDate, MISSING_FIELD } from "../src/lib/nexus-extraction-spec";
import { PARSER_VERSION } from "../src/lib/nexus-extraction-meta";

const ROOT = path.resolve(import.meta.dirname, "..");
const MANIFEST = JSON.parse(readFileSync(path.join(ROOT, "reports/regression/manifest.json"), "utf8")) as {
  requiredColumns: string[];
  requiredMetadataFields: string[];
  forbiddenValues: string[];
};

function argValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1];
}

const folderArg = argValue("--folder") ?? "77";
const limitArg = Number(argValue("--limit") ?? "0");

async function extractTextFromPath(filePath: string): Promise<string> {
  const buffer = readFileSync(filePath);
  const name = path.basename(filePath).toLowerCase();

  if (name.endsWith(".txt")) return buffer.toString("utf8");
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ buffer })).value;
  }
  if (name.endsWith(".doc")) {
    const tmp = path.join(tmpdir(), `nexus-regression-${Date.now()}.doc`);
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

function listCvFiles(folder: string): string[] {
  const dir = path.join(ROOT, folder);
  if (!readdirSync(dir, { withFileTypes: true }).length) return [];
  return readdirSync(dir)
    .filter((f) => /\.(pdf|docx?|txt)$/i.test(f))
    .map((f) => path.join(dir, f))
    .sort();
}

type CaseResult = {
  file: string;
  pass: boolean;
  failures: string[];
  validationStatus?: string;
  validationCodes?: string[];
};

function assertCase(fileName: string, text: string): CaseResult {
  const failures: string[] = [];
  if (text.trim().length < 40) {
    return { file: fileName, pass: false, failures: ["No extractable text"] };
  }

  const result = analyzeCvFromText(text);
  const row = result.extraction;
  const meta = result.extractionMetadata;

  for (const col of MANIFEST.requiredColumns) {
    if (!(col in row)) failures.push(`Missing column: ${col}`);
  }

  if (EXTRACTION_HEADERS.length !== 6) {
    failures.push(`Expected 6 extraction headers, got ${EXTRACTION_HEADERS.length}`);
  }

  for (const forbidden of MANIFEST.forbiddenValues) {
    for (const value of Object.values(row)) {
      if (String(value).trim() === forbidden) failures.push(`Forbidden value "${forbidden}" in row`);
    }
  }

  if (!meta) {
    failures.push("Missing extractionMetadata");
  } else {
    if (meta.parserVersion !== PARSER_VERSION) {
      failures.push(`parserVersion mismatch: ${meta.parserVersion}`);
    }
    const today = getExtractionRunDate().iso.slice(0, 10);
    if (!meta.runDate.startsWith(today)) {
      failures.push(`runDate not dynamic today: ${meta.runDate}`);
    }
    for (const field of MANIFEST.requiredMetadataFields) {
      if (!(field in meta)) failures.push(`Metadata missing field: ${field}`);
    }
    if (!Array.isArray(meta.sectionsDetected) || meta.sectionsDetected.length === 0) {
      failures.push("sectionsDetected empty");
    }
    if (meta.trainingFinal !== row.training) {
      failures.push("trainingFinal !== extraction.training");
    }
    const fieldKeys = Object.keys(meta.fields ?? {});
    if (fieldKeys.length < 6) {
      failures.push(`Field provenance incomplete (${fieldKeys.length}/6)`);
    }
    if (meta.trainingClassified.length && meta.trainingRawAll.length === 0) {
      failures.push("trainingClassified populated but trainingRawAll empty");
    }
  }

  if (row.training === MISSING_FIELD && meta?.trainingRawAll.length) {
    /* valid — all items excluded */
  }

  return {
    file: fileName,
    pass: failures.length === 0,
    failures,
    validationStatus: meta?.validationStatus,
    validationCodes: meta?.validationCodes,
  };
}

async function main() {
  const files = listCvFiles(folderArg);
  const limited = limitArg > 0 ? files.slice(0, limitArg) : files;
  if (!limited.length) {
    console.error(`No CV files in ${path.join(ROOT, folderArg)}`);
    process.exit(1);
  }

  const results: CaseResult[] = [];
  for (const filePath of limited) {
    const text = await extractTextFromPath(filePath);
    results.push(assertCase(path.basename(filePath), text));
  }

  const passed = results.filter((r) => r.pass).length;
  const report = {
    generatedAt: new Date().toISOString(),
    parserVersion: PARSER_VERSION,
    runDate: getExtractionRunDate().iso,
    folder: folderArg,
    total: results.length,
    passed,
    failed: results.length - passed,
    results,
  };

  mkdirSync(path.join(ROOT, "reports/regression"), { recursive: true });
  const outPath = path.join(ROOT, "reports/regression", "latest.json");
  writeFileSync(outPath, JSON.stringify(report, null, 2));

  console.log(`v3 regression: ${passed}/${results.length} passed`);
  for (const r of results.filter((x) => !x.pass)) {
    console.log(`  FAIL ${r.file}: ${r.failures.join("; ")}`);
  }
  console.log(`Report: ${outPath}`);

  process.exit(passed === results.length ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
