import {
  getExtractionRunDate,
  MISSING_FIELD,
  UNABLE_TO_CALCULATE_EXPERIENCE,
} from "./nexus-extraction-spec";

export { MISSING_FIELD, UNABLE_TO_CALCULATE_EXPERIENCE };

/** Run-date as Date for tenure calculations (v3 — never hard-coded). */
export function experienceAsOf(): Date {
  const { iso } = getExtractionRunDate();
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** True when value is empty or a legacy missing sentinel. */
export function isMissingField(value: string | undefined | null): boolean {
  const t = (value ?? "").trim();
  return (
    !t ||
    /^(n\/a|unknown candidate|not mentioned|none listed|none|unknown|-)$/i.test(t)
  );
}

/** Normalize internal missing sentinels to v3 export wording. */
export function exportCellValue(value: string | undefined | null): string {
  if (isMissingField(value)) return MISSING_FIELD;
  return value!.trim();
}

/** Format years for Excel — numeric one decimal or v3 unable string. */
export function formatExperienceYears(years: number, calculable = true): string {
  if (!calculable || !Number.isFinite(years) || years <= 0) {
    return UNABLE_TO_CALCULATE_EXPERIENCE;
  }
  return `${years.toFixed(1)} Years`;
}

/** Map legacy parser output to v3 missing value where appropriate. */
export function normalizeMissingField(value: string | undefined | null): string {
  if (isMissingField(value)) return MISSING_FIELD;
  return value!.trim();
}

/** Normalize department return from parser to v3 taxonomy label. */
export function normalizeDepartmentOutput(dept: string): string {
  if (isMissingField(dept)) return MISSING_FIELD;
  if (/^information technology$/i.test(dept.trim())) return "IT";
  return dept.trim();
}
