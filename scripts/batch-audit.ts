/**
 * Audit batch completion — list employees missing AI review.
 *
 * Usage: npm run batch:audit
 */
import { loadEnvLocal } from "../src/lib/load-env-local";
import { listEmployees } from "../src/lib/store";

loadEnvLocal();

async function main() {
  const employees = await listEmployees();
  const uploads = employees.filter((e) => e.source === "upload");
  const missing = uploads.filter((e) => e.extractionReview?.llmReviewed !== true);

  console.log(`Upload employees: ${uploads.length}`);
  console.log(`AI-reviewed: ${uploads.length - missing.length}`);
  console.log(`Missing llmReviewed: ${missing.length}`);

  if (missing.length) {
    console.log("\nFiles needing AI review:");
    for (const e of missing.slice(0, 50)) {
      console.log(`  - ${e.fileName ?? e.name} (${e.extractionReview?.notes ?? "no review"})`);
    }
    if (missing.length > 50) console.log(`  ... and ${missing.length - 50} more`);
    process.exit(1);
  }

  console.log("\nAll upload employees have llmReviewed=true");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
