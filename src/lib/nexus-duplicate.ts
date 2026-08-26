import { candidateKeys } from "./person-name";
import type { Employee } from "./types";

export type DuplicateMatch = {
  employee: Employee;
  confidence: number;
  reasons: string[];
};

function normalizeEmail(email?: string): string {
  return (email ?? "").trim().toLowerCase();
}

function normalizePhone(phone?: string): string {
  return (phone ?? "").replace(/\D/g, "");
}

function linkedInId(text: string): string {
  const m = text.match(/linkedin\.com\/in\/([a-z0-9_-]+)/i);
  return m?.[1]?.toLowerCase() ?? "";
}

/** Fuzzy duplicate scoring per v3 spec (calibrate with labeled data). */
export function scoreDuplicateCandidate(
  incoming: { name: string; email?: string; phone?: string; rawText?: string; employer?: string; title?: string },
  existing: Employee,
): DuplicateMatch {
  const reasons: string[] = [];
  let score = 0;

  const inKeys = new Set(candidateKeys(incoming.name, incoming.email));
  const exKeys = candidateKeys(existing.extraction?.name || existing.name, existing.email);
  if (inKeys.size && exKeys.some((k) => inKeys.has(k))) {
    score += 0.45;
    reasons.push("name/email key match");
  }

  const inEmail = normalizeEmail(incoming.email);
  const exEmail = normalizeEmail(existing.email);
  if (inEmail && exEmail && inEmail === exEmail) {
    score += 0.35;
    reasons.push("exact email");
  }

  const inPhone = normalizePhone(incoming.phone);
  const exPhone = normalizePhone(existing.phone);
  if (inPhone.length >= 8 && inPhone === exPhone) {
    score += 0.25;
    reasons.push("exact phone");
  }

  const inLi = linkedInId(incoming.rawText ?? "");
  const exLi = linkedInId(existing.rawText ?? "");
  if (inLi && exLi && inLi === exLi) {
    score += 0.3;
    reasons.push("linkedin url");
  }

  const inEmp = (incoming.employer ?? "").trim().toLowerCase();
  const exEmp = (existing.extraction?.employer || existing.currentEmployer || "").trim().toLowerCase();
  if (inEmp && exEmp && inEmp === exEmp && !/not mentioned/i.test(inEmp)) {
    score += 0.1;
    reasons.push("same employer");
  }

  const inTitle = (incoming.title ?? "").trim().toLowerCase();
  const exTitle = (existing.extraction?.position || existing.currentTitle || "").trim().toLowerCase();
  if (inTitle && exTitle && inTitle === exTitle && inTitle.length > 4) {
    score += 0.08;
    reasons.push("same title");
  }

  return { employee: existing, confidence: Math.min(score, 1), reasons };
}

export function findBestDuplicate(
  incoming: { name: string; email?: string; phone?: string; rawText?: string; employer?: string; title?: string },
  employees: Employee[],
): DuplicateMatch | undefined {
  let best: DuplicateMatch | undefined;
  for (const employee of employees) {
    const match = scoreDuplicateCandidate(incoming, employee);
    if (match.confidence < 0.75) continue;
    if (!best || match.confidence > best.confidence) best = match;
  }
  return best;
}

/** ≥0.90 auto-match; 0.75–0.89 review; <0.75 separate. */
export function duplicateAction(confidence: number): "merge" | "review" | "separate" {
  if (confidence >= 0.9) return "merge";
  if (confidence >= 0.75) return "review";
  return "separate";
}
