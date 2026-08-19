/**
 * Full notebook LLM vs local code comparison report.
 * Run: npx tsx scripts/compare-notebook-llm.ts
 */
import { readFileSync, writeFileSync } from "fs";
import { parseCvText } from "../src/lib/parser";

const NOTEBOOK: Array<{
  key: string;
  match: RegExp;
  fileHint: RegExp;
  name: string;
  employer: string;
  department: string;
  position: string;
  years: number;
  training: string;
}> = [
  { key: "mohamed-abd-alsalam", fileHint: /alaseel|mohamed.*cv \(1\)|abd alsalam/i, match: /mohamed abd alsalam/i, name: "Amr Mohamed Abd Alsalam", employer: "Mindspace Holding", department: "Finance", position: "Senior Accountant", years: 19.5, training: "Microsoft Office (Certified in Word & Excel)" },
  { key: "allam", fileHint: /allam/i, match: /amr allam\b/i, name: "Amr Allam", employer: "National Bank of Egypt", department: "Branches", position: "Call Center Agent", years: 5.3, training: "Digital Marketing Diploma (Google); ICDL Certification; Soft Skills Diploma (Harvard Business Center); Communication Skills Course (Tera Courses)" },
  { key: "amir", fileHint: /amir eg/i, match: /amir hassan ibrahim/i, name: "Amr Amir Hassan Ibrahim Shehata", employer: "Link design", department: "Marketing", position: "Reels Creator", years: 5.1, training: "Fundamental of computer networks; Fundamental of flutter (Online)" },
  { key: "mohamadien", fileHint: /mohamadien/i, match: /ashraf hassan mohamadien/i, name: "Amr Ashraf Hassan Mohamadien", employer: "Banque du Caire", department: "SMEs", position: "Relationship Manager – Liabilities & Credit", years: 2.8, training: "Banking Diploma (BUE); Professional Financial Accounting (PFA); ICDL; Human Resource Management" },
  { key: "ashraf-mohammed", fileHint: /ashraf mohammed resume/i, match: /ashraf mohammed\b/i, name: "Amr Ashraf Mohammed", employer: "Banque du Caire", department: "Branches", position: "Teller", years: 6.5, training: "Customer Service Program (New Horizons); Anti-Money Laundering (AML) Certificate (Egyptian Banking Institute)" },
  { key: "abd-elmoneim", fileHint: /elmoneim/i, match: /abd-elmoneim|abd elmoneim/i, name: "Amr Ashraf Abd-Elmoneim", employer: "Allianz Egypt", department: "Retail", position: "Bancassurance Officer", years: 6.5, training: "FRA Level 1 (AFSA Code); YAT Professional Diploma (Web Design); YAT Professional Diploma (CCNA Routing & Switching)" },
  { key: "tawfik", fileHint: /ashraf_1|ashraf tawfik/i, match: /ashraf tawfik/i, name: "Amr Ashraf Tawfik", employer: "Abu Dhabi Islamic Bank", department: "Branches", position: "Personal Banker", years: 2.8, training: "Customer Service Training Course" },
  { key: "askar", fileHint: /askar/i, match: /nabil askar/i, name: "Amr Nabil Askar", employer: "Kilvvr (Orascom Financial)", department: "Finance", position: "Head of Finance", years: 16.8, training: "Certified Public Accountant (CPA)" },
  { key: "atef", fileHint: /atef/i, match: /atef abdelhameed/i, name: "Amr Atef Abdelhameed", employer: "MOT for Investment & Dev.", department: "Public Affairs", position: "Head of Government Relations", years: 11.3, training: "Microsoft Access level I (EBI); Microsoft Access level II (EBI)" },
  { key: "abdel-fatah", fileHint: /amr bank\.pdf|abdel-fatah/i, match: /abdel-fatah/i, name: "Amr Abdel-Fatah", employer: "National Bank of Egypt", department: "Branches", position: "Assist Team – Senior Customer Service", years: 3.5, training: "Customer Experience (CX) for Business Success (HP LIFE)" },
  { key: "abdalkader", fileHint: /c\.v 2025\.pdf|abdalkader/i, match: /abdalkader ahmed/i, name: "Amr Abdalkader Ahmed", employer: "Middle East CO.", department: "Finance", position: "Accountant", years: 4.4, training: "Professional Financial Accountant" },
  { key: "selim", fileHint: /cv_3|selim/i, match: /ashraf mohamed selim/i, name: "Amr Ashraf Mohamed Selim", employer: "Abu Dhabi Islamic Bank", department: "Retail", position: "Senior Sales Officer", years: 8.6, training: "Falsification and forgery program (ENBD); Sales through service (ENBD); Anti-money laundry (ENBD); Sales Hunters program (ENBD/ADIB)" },
  { key: "el-kady", fileHint: /el kady|kady cv/i, match: /hassan hossam el din|el kady/i, name: "Amr Hassan Hossam El Din El Kady", employer: "Banque du Caire", department: "SMEs", position: "SME Senior Relationship Manager", years: 10.5, training: "Credit Course (Egyptian Banking Institute 2018)" },
  { key: "ehab", fileHint: /ehab/i, match: /ehab abdel sattar/i, name: "Amr Ehab Abdel Sattar Tawfik", employer: "Arab Bank", department: "Branches", position: "Customer Service Representative", years: 1.8, training: "None listed" },
  { key: "el-samman", fileHint: /el samman/i, match: /el[- ]samman/i, name: "Amr El-Samman", employer: "Mashreq Bank", department: "Retail", position: "AVP - Head of Cards Portfolio", years: 16.0, training: "Retail Credit Risk (AUC); Operational Risk Best Practices (EBI); I-Score; Python Programming (EBI); Operational Risk Management (AUC); Negotiation & Interpersonal Skills; Intermediate Excel" },
  { key: "hamdy", fileHint: /elzafarany|hamdy/i, match: /hamdy anwar|elzafarany/i, name: "Amr Hamdy Anwar", employer: "Arab African International Bank", department: "Risk", position: "Governance, Risk and Compliance Manager", years: 17.1, training: "ISO27001 Lead Implementer; Certified in Cybersecurity (ISC2); GRCP; GRCA; Six sigma yellow belt; Train the Trainer; Compliance and CBE regulations; AML" },
  { key: "elmenshawy", fileHint: /elmenshawy/i, match: /yousry ahmed elmenshawy|elmenshawy/i, name: "Amr Yousry Ahmed Elmenshawy", employer: "Arab Urban Investment (TMG)", department: "Finance", position: "Accounting Manager", years: 10.6, training: "Training in Customer Service, Business Correspondence, and Global Communication (Dale Carnegie & Berlitz)" },
  { key: "elshafie", fileHint: /elshafie/i, match: /elshafie|el shafie/i, name: "Amr ElShafie", employer: "EG Bank", department: "Retail", position: "Private Banking Team Leader", years: 12.6, training: "Maximizing Sales in Banking Sector (EBI); Sales Techniques (EBI); Coaching For Impact (PMI); Team Management & Communication (PMI); Managing Change (PMI); Rising Leaders Program" },
  { key: "gabreel", fileHint: /elsherif|gabreel/i, match: /gabreel abdellah|elsherif/i, name: "Amr Gabreel Abdellah Mohamed", employer: "Vodafone (Most Recent)", department: "Retail", position: "Customer Service Advisor", years: 2.0, training: "ICDL (Self Study)" },
  { key: "eltabey", fileHint: /eltabey/i, match: /ali hassan eltabey|eltabey/i, name: "Amr Ali Hassan Eltabey", employer: "El Salam Hydraulic Company", department: "HR", position: "AR Accountant & HR Specialist", years: 2.2, training: "ICDL; Basics of Capital Market (Egyptian Exchange); Basics of Clearing & Central Depository; Basics of Non-Banking Financial Activities (FRA)" },
  { key: "amr-ahmed", fileHint: /eltoukhey|hdl/i, match: /eltoukhey|hdl egypt/i, name: "Amr Ahmed", employer: "HDL Egypt", department: "Risk", position: "CRM & Operations Manager", years: 7.2, training: "Customer Experience (CIB Foundation); Financial Inclusion (CIB Foundation)" },
  { key: "essam-hafez", fileHint: /essam 8 2023|essam eldin|hafez/i, match: /essam eldin ahmed hafez|essam hafez/i, name: "Amr Essam Eldin Ahmed Hafez", employer: "Alexbank", department: "Finance", position: "GTB Senior Associate, Cash Management Senior Sales Officer", years: 16.3, training: "None listed" },
  { key: "essam-ibrahim", fileHint: /essam ibrahim/i, match: /essam ibrahim/i, name: "Amr Essam Ibrahim", employer: "National Bank of Egypt", department: "Retail", position: "Product Development Specialist (Retail)", years: 10.0, training: "None listed" },
  { key: "essam-ramadan", fileHint: /essam ramadan/i, match: /essam ramadan/i, name: "Amr Essam Ramadan", employer: "Banque du Caire", department: "Finance", position: "Section Head", years: 8.6, training: "IFRS (EBI); Sales Master (Etisalat Misr); ACCA DipIFR Qualified" },
  { key: "ezzat", fileHint: /ezzat/i, match: /abdallah ezzat|amr ezzat/i, name: "Amr Abdallah Ezzat", employer: "MetLife at Alex Bank", department: "Retail", position: "Senior Insurance Planner", years: 12.3, training: "None listed" },
  { key: "galal", fileHint: /galal/i, match: /galal mohamed/i, name: "Amr Galal Mohamed", employer: "Alex Bank", department: "Retail", position: "Credit Cards Installment Manager", years: 10.4, training: "None listed" },
  { key: "gamal", fileHint: /gamal mousa|gamal 2025/i, match: /gamal mousa/i, name: "Amr Gamal Mousa", employer: "Fawry", department: "Retail", position: "Digital Payments Sector Manager", years: 13.0, training: "Digital Marketing (Vodafone Academy); Vodafone Way of Sales Essentials; Contemporary Leadership (Canadian Center); Managerial Model of Egyptian Stock Exchange" },
  { key: "khalifa", fileHint: /alex\.pdf|khalifa/i, match: /alaa khalifa/i, name: "Amr Alaa Khalifa", employer: "Bank Masr", department: "Retail", position: "Sales Representative", years: 5.7, training: "Professional Financial Accountant Diploma (PFAD); Electronic Accounting Diploma (EAD); ICDL" },
];

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function fieldMatch(got: string, want: string, fuzzy = true) {
  const g = norm(got);
  const w = norm(want);
  if (!w || w === "none listed") return got === "N/A" || /none listed/i.test(got);
  if (g.includes(w) || w.includes(g)) return true;
  if (!fuzzy) return false;
  const wantTokens = w.split(" ").filter((t) => t.length > 3);
  const hits = wantTokens.filter((t) => g.includes(t)).length;
  return hits >= Math.max(1, Math.ceil(wantTokens.length * 0.5));
}

function yearsClose(got: string, want: number) {
  const n = Number(got.replace(/[^\d.]/g, ""));
  return Math.abs(n - want) <= 1.0;
}

function findEmployee(ref: (typeof NOTEBOOK)[number]) {
  const store = JSON.parse(readFileSync("data/store.json", "utf8")) as {
    employees: Array<{ name: string; rawText?: string; fileName?: string }>;
  };
  const byFile = store.employees.find((e) => ref.fileHint.test(`${e.fileName ?? ""}`));
  if (byFile?.rawText) return byFile;
  const hint = norm(ref.name).split(" ").slice(0, 4);
  return store.employees.find((e) => {
    const hay = norm(`${e.name} ${e.rawText?.slice(0, 120) ?? ""} ${e.fileName ?? ""}`);
    return ref.match.test(hay) && hint.filter((t) => t.length > 2 && hay.includes(t)).length >= Math.min(2, hint.length);
  }) ?? store.employees.find((e) => ref.match.test(`${e.name} ${e.rawText ?? ""} ${e.fileName ?? ""}`));
}

type Row = {
  key: string;
  name: string;
  status: "missing" | "pass" | "partial";
  fields: Record<string, { llm: string; code: string; ok: boolean }>;
};

const rows: Row[] = [];
const totals = { employer: 0, department: 0, position: 0, years: 0, training: 0, full: 0, matched: 0 };

for (const ref of NOTEBOOK) {
  const emp = findEmployee(ref);
  if (!emp?.rawText) {
    rows.push({ key: ref.key, name: ref.name, status: "missing", fields: {} });
    continue;
  }

  totals.matched++;
  const code = parseCvText(emp.rawText, emp.fileName).extraction!;
  const fields = {
    employer: {
      llm: ref.employer,
      code: code.employer,
      ok: fieldMatch(code.employer, ref.employer),
    },
    department: {
      llm: ref.department,
      code: code.department,
      ok: fieldMatch(code.department, ref.department, false),
    },
    position: {
      llm: ref.position,
      code: code.position,
      ok: fieldMatch(code.position, ref.position),
    },
    years: {
      llm: `${ref.years.toFixed(1)} Years`,
      code: code.years,
      ok: yearsClose(code.years, ref.years),
    },
    training: {
      llm: ref.training,
      code: code.training,
      ok: fieldMatch(code.training, ref.training) || (ref.training === "None listed" && code.training === "N/A"),
    },
  };

  for (const key of ["employer", "department", "position", "years", "training"] as const) {
    if (fields[key].ok) totals[key]++;
  }

  const pass = Object.values(fields).every((f) => f.ok);
  if (pass) totals.full++;
  rows.push({ key: ref.key, name: code.name, status: pass ? "pass" : "partial", fields });
}

console.log("=".repeat(90));
console.log("NOTEBOOK LLM vs LOCAL CODE — Amr CV benchmark (28 profiles)");
console.log("=".repeat(90));
console.log(`CVs in store: ${totals.matched}/${NOTEBOOK.length}  |  Full match: ${totals.full}/${totals.matched}`);
console.log(
  `Field accuracy: employer ${totals.employer}/${totals.matched}  dept ${totals.department}/${totals.matched}  position ${totals.position}/${totals.matched}  years ${totals.years}/${totals.matched}  training ${totals.training}/${totals.matched}`,
);
console.log("");

for (const row of rows) {
  if (row.status === "missing") {
    console.log(`— MISSING  ${row.name}`);
    continue;
  }
  const icon = row.status === "pass" ? "✓" : "✗";
  console.log(`${icon} ${row.name}`);
  if (row.status !== "pass") {
    for (const [field, val] of Object.entries(row.fields)) {
      if (!val.ok) {
        console.log(`    ${field.padEnd(10)} LLM: ${val.llm.slice(0, 70)}${val.llm.length > 70 ? "…" : ""}`);
        console.log(`    ${"".padEnd(10)} CODE: ${val.code.slice(0, 70)}${val.code.length > 70 ? "…" : ""}`);
      }
    }
  }
}

const reportPath = "data/notebook-comparison.json";
writeFileSync(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), totals, rows }, null, 2));
console.log(`\nDetailed JSON report: ${reportPath}`);
