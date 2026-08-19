import { readFileSync, readdirSync, writeFileSync, unlinkSync } from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { tmpdir } from "os";
import { parseCvText } from "../src/lib/parser";

const FOLDER = path.join(import.meta.dirname, "..", "77");
const BAD =
  /\b(maintaining|understood|assessed|key skills|organization and|mohandessin|helio|direct sales officer|customer service associate|senior customer service)\b/i;

async function textFrom(file: string): Promise<string> {
  const buf = readFileSync(path.join(FOLDER, file));
  if (file.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ buffer: buf })).value;
  }
  if (file.endsWith(".doc")) {
    const tmp = path.join(tmpdir(), `emp-${Date.now()}.doc`);
    writeFileSync(tmp, buf);
    try {
      return spawnSync("textutil", ["-convert", "txt", "-stdout", tmp], { encoding: "utf8" }).stdout;
    } finally {
      try {
        unlinkSync(tmp);
      } catch {
        /* ignore */
      }
    }
  }
  const { extractText } = await import("unpdf");
  return (await extractText(new Uint8Array(buf), { mergePages: true })).text;
}

async function main() {
  const files = readdirSync(FOLDER).filter((f) => /\.(pdf|docx?)$/i.test(f)).sort();
  let na = 0;
  let bad = 0;
  let good = 0;
  const issues: { file: string; employer: string; flag: string }[] = [];
  const sample: { file: string; employer: string }[] = [];

  for (const file of files) {
    try {
      const text = await textFrom(file);
      if (!text?.trim()) continue;
      const emp = parseCvText(text, file).extraction?.employer || "N/A";
      sample.push({ file, employer: emp });
      if (emp === "N/A") {
        na++;
        issues.push({ file, employer: emp, flag: "N/A" });
      } else if (BAD.test(emp) || (emp.endsWith(".") && emp.split(/\s+/).length >= 4)) {
        bad++;
        issues.push({ file, employer: emp, flag: "BAD" });
      } else {
        good++;
      }
    } catch (e) {
      issues.push({ file, employer: String(e), flag: "ERR" });
    }
  }

  console.log("Employer stats:", { good, na, bad, total: files.length });
  console.log("\nIssues:");
  issues.forEach((i) => console.log(i.flag, i.file, "->", i.employer.slice(0, 80)));
}

main();
