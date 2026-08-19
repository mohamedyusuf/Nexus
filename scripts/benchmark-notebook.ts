/**
 * Benchmark local extraction against the notebook LLM reference sheet (28 Amr CVs).
 * Run: npx tsx scripts/benchmark-notebook.ts
 */
import { readFileSync } from "fs";
import { buildExtraction } from "../src/lib/extraction";
import { inferPersonName, parseCvText } from "../src/lib/parser";

const NOTEBOOK_EXPECTED: Array<{
  match: RegExp;
  employer: string;
  department: string;
  position: string;
  years: number;
  trainingIncludes?: string[];
}> = [
  { match: /mohamed abd alsalam/i, employer: "Mindspace", department: "Finance", position: "Senior Accountant", years: 19.5 },
  { match: /amr allam\b/i, employer: "National Bank of Egypt", department: "Branches", position: "Call Center", years: 5.3, trainingIncludes: ["Digital Marketing", "ICDL"] },
  { match: /amir hassan ibrahim/i, employer: "Link design", department: "Marketing", position: "Reels Creator", years: 5.1, trainingIncludes: ["computer networks", "flutter"] },
  { match: /ashraf hassan mohamadien/i, employer: "Banque du Caire", department: "SMEs", position: "Relationship Manager", years: 2.8 },
  { match: /ashraf mohammed\b/i, employer: "Banque du Caire", department: "Branches", position: "Teller", years: 6.5 },
  { match: /abd-elmoneim/i, employer: "Allianz", department: "Retail", position: "Bancassurance", years: 6.5 },
  { match: /ashraf tawfik/i, employer: "Abu Dhabi Islamic", department: "Branches", position: "Personal Banker", years: 2.8 },
  { match: /nabil askar/i, employer: "Kilvvr", department: "Finance", position: "Head of Finance", years: 16.8, trainingIncludes: ["CPA"] },
  { match: /atef abdelhameed/i, employer: "MOT", department: "Public Affairs", position: "Government Relations", years: 11.3 },
  { match: /abdel-fatah/i, employer: "National Bank of Egypt", department: "Branches", position: "Customer Service", years: 3.5 },
  { match: /abdalkader ahmed/i, employer: "Middle East", department: "Finance", position: "Accountant", years: 4.4 },
  { match: /ashraf mohamed selim/i, employer: "Abu Dhabi Islamic", department: "Retail", position: "Senior Sales", years: 8.6 },
  { match: /hassan hossam el din/i, employer: "Banque du Caire", department: "SMEs", position: "Relationship Manager", years: 10.5 },
  { match: /ehab abdel sattar/i, employer: "Arab Bank", department: "Branches", position: "Customer Service", years: 1.8 },
  { match: /el-samman/i, employer: "Mashreq", department: "Retail", position: "Cards Portfolio", years: 16.0 },
  { match: /hamdy anwar/i, employer: "Arab African", department: "Risk", position: "Governance", years: 17.1 },
  { match: /yousry ahmed elmenshawy/i, employer: "Arab Urban", department: "Finance", position: "Accounting Manager", years: 10.6 },
  { match: /elshafie/i, employer: "EG Bank", department: "Retail", position: "Private Banking", years: 12.6 },
  { match: /gabreel abdellah/i, employer: "Vodafone", department: "Retail", position: "Customer Service", years: 2.0 },
  { match: /ali hassan eltabey/i, employer: "El Salam", department: "HR", position: "Accountant", years: 2.2 },
  { match: /^amr ahmed\b/i, employer: "HDL", department: "Risk", position: "CRM", years: 7.2 },
  { match: /essam eldin ahmed hafez/i, employer: "Alexbank", department: "Finance", position: "GTB", years: 16.3 },
  { match: /essam ibrahim/i, employer: "National Bank of Egypt", department: "Retail", position: "Product Development", years: 10.0 },
  { match: /essam ramadan/i, employer: "Banque du Caire", department: "Finance", position: "Section Head", years: 8.6, trainingIncludes: ["IFRS"] },
  { match: /abdallah ezzat/i, employer: "MetLife", department: "Retail", position: "Insurance Planner", years: 12.3 },
  { match: /galal mohamed/i, employer: "Alex Bank", department: "Retail", position: "Credit Cards Installment", years: 10.4 },
  { match: /gamal mousa/i, employer: "Fawry", department: "Retail", position: "Digital Payments", years: 13.0 },
  { match: /alaa khalifa/i, employer: "Bank Masar", department: "Retail", position: "Sales Representative", years: 5.7 },
];

function includes(hay: string, needle: string) {
  return hay.toLowerCase().includes(needle.toLowerCase());
}

function yearsClose(got: string, want: number) {
  const n = Number(got.replace(/[^\d.]/g, ""));
  return Math.abs(n - want) <= 1.0;
}

const store = JSON.parse(readFileSync("data/store.json", "utf8")) as {
  employees: Array<{ name: string; rawText?: string; fileName?: string; extraction?: unknown }>;
};

let matched = 0;
let scores = { employer: 0, department: 0, position: 0, years: 0, training: 0 };

console.log("Notebook benchmark vs local extraction\n");
for (const exp of NOTEBOOK_EXPECTED) {
  const emp = store.employees.find((e) => exp.match.test(e.name) || exp.match.test(e.rawText ?? "") || exp.match.test(e.fileName ?? ""));
  if (!emp?.rawText) {
    console.log(`— MISSING CV: ${exp.match}`);
    continue;
  }
  matched++;
  const row = parseCvText(emp.rawText, emp.fileName).extraction!;
  const checks = {
    employer: includes(row.employer, exp.employer),
    department: includes(row.department, exp.department),
    position: includes(row.position, exp.position),
    years: yearsClose(row.years, exp.years),
    training:
      !exp.trainingIncludes?.length ||
      exp.trainingIncludes.every((t) => includes(row.training, t)) ||
      (exp.trainingIncludes.length === 0 && row.training === "N/A"),
  };
  for (const k of Object.keys(checks) as (keyof typeof checks)[]) {
    if (checks[k]) scores[k]++;
  }
  const ok = Object.values(checks).every(Boolean);
  console.log(`${ok ? "✓" : "✗"} ${row.name}`);
  if (!ok) {
    if (!checks.employer) console.log(`    employer: ${row.employer} (want ~${exp.employer})`);
    if (!checks.department) console.log(`    dept:     ${row.department} (want ${exp.department})`);
    if (!checks.position) console.log(`    position: ${row.position} (want ~${exp.position})`);
    if (!checks.years) console.log(`    years:    ${row.years} (want ${exp.years})`);
    if (!checks.training) console.log(`    training: ${row.training.slice(0, 80)}`);
  }
}

console.log(`\nMatched ${matched}/${NOTEBOOK_EXPECTED.length} CVs in store`);
console.log(
  `Scores — employer ${scores.employer}/${matched}, dept ${scores.department}/${matched}, position ${scores.position}/${matched}, years ${scores.years}/${matched}, training ${scores.training}/${matched}`,
);
