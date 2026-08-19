/**
 * Single-profile benchmark: Amr El-Samman vs notebook LLM reference.
 * Run: npx tsx scripts/test-el-samman.ts
 */
import { readFileSync } from "fs";
import { parseCvText } from "../src/lib/parser";
import { parseExperienceRoles } from "../src/lib/extraction";

const NOTEBOOK = {
  name: "Amr El-Samman",
  employer: "Mashreq Bank",
  department: "Retail",
  position: "AVP - Head of Cards Portfolio",
  years: 16.0,
  training: [
    "Retail Credit Risk",
    "Operational Risk Best Practices",
    "I-Score",
    "Python Programming",
    "Operational Risk Management",
    "Negotiation",
    "Intermediate Excel",
  ],
};

function includes(hay: string, needle: string) {
  return hay.toLowerCase().includes(needle.toLowerCase());
}

const store = JSON.parse(readFileSync("data/store.json", "utf8")) as {
  employees: Array<{ name: string; rawText?: string; fileName?: string }>;
};

const emp = store.employees.find((e) => /el[- ]?samman/i.test(`${e.name} ${e.fileName ?? ""}`));
if (!emp?.rawText) {
  console.error("Amr El-Samman not found in store — upload 77/Amr El Samman CV.pdf first.");
  process.exit(1);
}

const row = parseCvText(emp.rawText, emp.fileName).extraction!;
const roles = parseExperienceRoles(emp.rawText).slice(0, 5);

console.log("NOTEBOOK REFERENCE");
console.log(NOTEBOOK);
console.log("\nLOCAL EXTRACTION");
console.log(row);
console.log("\nPARSED ROLES (first 5)");
console.log(roles);

const checks = {
  employer: includes(row.employer, "Mashreq"),
  department: row.department === NOTEBOOK.department,
  position: includes(row.position, "Head of Cards") || includes(row.position, "AVP"),
  years: Math.abs(Number(row.years.replace(/[^\d.]/g, "")) - NOTEBOOK.years) <= 1.0,
  training: NOTEBOOK.training.every((t) => includes(row.training, t)),
};

console.log("\nMATCH CHECK");
for (const [key, ok] of Object.entries(checks)) {
  console.log(`${ok ? "✓" : "✗"} ${key}`);
}

const passCount = Object.values(checks).filter(Boolean).length;
console.log(`\n${passCount}/${Object.keys(checks).length} fields match notebook`);
process.exit(passCount === Object.keys(checks).length ? 0 : 1);
