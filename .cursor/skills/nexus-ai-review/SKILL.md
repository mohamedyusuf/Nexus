---
name: nexus-ai-review
description: >-
  Run Nexus v3 CV extraction AI review via OpenRouter, interpret validation
  codes (E001–E015), and fix extraction-review pipeline. Use when reviewing CV
  uploads, reimplementing extraction QA, or running review:extraction scripts.
---

# Nexus AI Review (v3)

## Spec sources (repo root)

- `Nexus_AI_Inclusive_Master_Extraction_Prompt_v3_Dynamic_Date_All_Statuses.txt`
- `Nexus_CV_Extraction_Technical_Corrections_and_Implementation_Specification.docx`

## Architecture principle

**AI interprets unstructured CV text; deterministic code calculates, normalizes, and validates.**

```
CV → local parse → AI QA review → auto-fix → store extractionReview
```

AI review must NOT replace timeline math or overlap merging (handled in `src/lib/extraction.ts`).

## Key modules

| Module | Role |
|--------|------|
| `src/lib/nexus-extraction-spec.ts` | Run date, department taxonomy, validation codes, patterns |
| `src/lib/nexus-review-prompt.ts` | v3 system/user prompts (dynamic run date) |
| `src/lib/nexus-review-heuristics.ts` | Local E001–E015 checks before/after LLM |
| `src/lib/extraction-review.ts` | OpenRouter orchestration, auto-fix, multi-pass |
| `scripts/review-extraction.ts` | Batch CLI review + JSON report |

## Run date

Use `getExtractionRunDate()` — **never hard-code**. Present/Current roles end on today's date.

## Six columns

Name · Current/Most Recent Bank · Department · Position · Years of Experience · Training Programs

Missing values: `Not Mentioned` · Experience insufficient: `Unable to calculate accurately`

## Validation codes

| Code | Meaning |
|------|---------|
| E001 | Invalid name |
| E002 | Name label contamination |
| E003 | Missing employer |
| E004 | Employer contains position |
| E005 | Employer contains date |
| E006 | Position is responsibility |
| E007 | Position contains date |
| E008 | Invalid department |
| E009 | Low department confidence |
| E010 | Experience date conflict |
| E011 | Overlapping experience |
| E012 | Training contamination |
| E013–E015 | Duplicate / multi / zero candidates |

Status: `PASS` | `REVIEW` | `FAIL`

## CLI

```bash
# Requires OPENROUTER_API_KEY in .env.local
npm run review:extraction -- --folder 77 --limit 5
npm run review:extraction -- --file "candidate.pdf"
npm run review:extraction -- --apply          # apply fixes, show before/after
npm run review:extraction -- --retry-pass 2
```

Report: `reports/extraction-review.json` (includes `validationSummary`, `codes` per file).

## Env vars

- `OPENROUTER_API_KEY` — required
- `OPENROUTER_MODEL` — default `qwen/qwen-2.5-7b-instruct`
- `OPENROUTER_ACCURACY_PASSES` — multi-pass review (default 2 local, 1 Vercel)
- `OPENROUTER_REVIEW_DELAY_MS` — delay between files in CLI

## v3 compliance checklist

- Dynamic run date: `experienceAsOf()` / `getExtractionRunDate()` — not hard-coded
- Missing values: `Not Mentioned`, `Unable to calculate accurately` (not N/A)
- Excel: `Master_Candidates_Database.xlsx` — Candidates / Source Audit / Skipped Files
- Validation E001–E015 + PASS/REVIEW/FAIL persisted on `extractionReview`
- SHA-256 file dedup, batch numbers, batch reconciliation on upload
- Updated Candidate merge on duplicate upload
- English training excluded in parser + review

1. Update `nexus-review-prompt.ts` (condensed operational prompt)
2. Mirror rule changes in `nexus-review-heuristics.ts` for deterministic pre-checks
3. Run `npm run review:extraction -- --folder 77 --limit 3 --apply`
4. Verify upload flow: `POST /api/upload` persists `extractionReview`

## Training field rules (final export)

**Include:** professional certs, banking/compliance training, in-progress certs (CMA In Progress → CMA)

**Exclude:** degrees, internships, student activities, **English-language courses** (IELTS, Berlitz, CEFR, etc.)

## Department taxonomy

Use controlled list in `NEXUS_DEPARTMENTS` — classify from title/function, not employer industry alone.
