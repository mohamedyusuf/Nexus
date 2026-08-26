#!/usr/bin/env bash
# Run 2000-CV batch on local Mac (prevents sleep, logs to reports/batch/run.log)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FOLDER="${1:?Usage: ./scripts/run-batch-2000.sh /path/to/cv/folder}"
mkdir -p "$ROOT/reports/batch"
cd "$ROOT"
echo "Starting batch: folder=$FOLDER"
echo "Log: $ROOT/reports/batch/run.log"
exec caffeinate -i npx tsx scripts/batch-process.ts "$FOLDER" --resume --batch-size=100 \
  2>&1 | tee -a "$ROOT/reports/batch/run.log"
