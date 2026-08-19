import { NextResponse } from "next/server";
import { analyzeParsedCv } from "@/lib/analyzer";
import { candidateKeys } from "@/lib/person-name";
import { extractTextFromFile, parseCvText } from "@/lib/parser";
import {
  appendAudit,
  findDuplicateEmployee,
  listEmployees,
  saveJob,
  uid,
  upsertEmployees,
} from "@/lib/store";
import { buildStrategy } from "@/lib/strategy";
import type { Employee, SourceAuditEntry, UploadJob } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_BATCH = 40;

export async function POST(request: Request) {
  const url = new URL(request.url);
  const finalize = url.searchParams.get("finalize") === "1";
  const form = await request.formData();
  const files = form.getAll("files").filter((f): f is File => f instanceof File);

  if (!files.length && !finalize) {
    return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
  }
  if (files.length > MAX_BATCH) {
    return NextResponse.json({ error: `Upload at most ${MAX_BATCH} files per batch` }, { status: 400 });
  }

  const results: UploadJob[] = [];
  const created: Employee[] = [];
  const audit: SourceAuditEntry[] = [];
  const batchSeen = new Map<string, string>();

  for (const file of files) {
    const fileName = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const job: UploadJob = {
      id: uid("job"),
      fileName,
      status: "parsing",
      startedAt: new Date().toISOString(),
    };

    try {
      const text = await extractTextFromFile(file);
      if (!text.trim()) {
        throw new Error("No extractable text (empty or image-only file)");
      }
      job.status = "analyzing";
      const parsed = parseCvText(text, file.name);
      const candidateName = parsed.extraction?.name || parsed.name;
      const existing = findDuplicateEmployee(candidateName, parsed.email);
      const keys = candidateKeys(candidateName, parsed.email);
      const batchDupName = keys.map((key) => batchSeen.get(key)).find(Boolean);

      if (existing || batchDupName) {
        const original = existing?.extraction?.name || existing?.name || batchDupName || candidateName;
        job.status = "skipped";
        job.duplicateOf = original;
        job.error = `Duplicate of ${original}`;
        job.finishedAt = new Date().toISOString();
        audit.push({
          fileName,
          status: "duplicate",
          candidateName,
          duplicateOf: original,
          reason: `Duplicate of ${original}`,
        });
      } else {
        const now = new Date().toISOString();
        const employee: Employee = {
          id: uid("emp"),
          source: "upload",
          name: parsed.name,
          email: parsed.email,
          phone: parsed.phone,
          location: parsed.location,
          currentTitle: parsed.currentTitle,
          currentEmployer: parsed.currentEmployer,
          department: parsed.department,
          seniority: parsed.seniority,
          yearsExperience: parsed.yearsExperience,
          education: parsed.education,
          certifications: parsed.certifications,
          languages: parsed.languages,
          rawText: text.slice(0, 20000),
          fileName: file.name,
          skills: parsed.skills,
          analysis: analyzeParsedCv(parsed),
          extraction: parsed.extraction!,
          createdAt: now,
          updatedAt: now,
        };
        created.push(employee);
        keys.forEach((key) => batchSeen.set(key, candidateName));
        job.status = "done";
        job.employeeId = employee.id;
        job.finishedAt = now;
        audit.push({
          fileName,
          status: "unique",
          candidateName,
        });
      }
    } catch (error) {
      job.status = "error";
      job.error = error instanceof Error ? error.message : "Failed to analyse CV";
      job.finishedAt = new Date().toISOString();
      audit.push({
        fileName,
        status: "skipped",
        reason: job.error,
      });
    }

    saveJob(job);
    results.push(job);
  }

  upsertEmployees(created);
  appendAudit(audit);
  if (finalize) buildStrategy(listEmployees());

  return NextResponse.json({
    jobs: results,
    processed: created.length,
    skipped: results.filter((j) => j.status === "skipped").length,
    failed: results.filter((j) => j.status === "error").length,
  });
}
