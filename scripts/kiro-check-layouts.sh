#!/usr/bin/env bash
# Runs the read-only layout-checker agent once per committed layout (headless Kiro CLI),
# saves each output, and prints a summary built only from the agents' final lines.
# The script computes no accidental-selection value itself: it copies what each agent reported.
set -u
cd "$(dirname "$0")/.." || exit 2

OUT_DIR="docs/kiro-cli-runs"
LOG="$OUT_DIR/run-log.tsv"
mkdir -p "$OUT_DIR"
printf 'layout\texit_code\tseconds\tfinal_line\n' > "$LOG"

files=(tools/dwell-sim-mcp/*-layout-*.json)
total_start=$(date +%s)
echo "kiro-cli version: $(kiro-cli --version 2>&1)"
echo "start: $(date)"

for f in "${files[@]}"; do
  base=$(basename "$f")
  name="${base%.json}"
  start=$(date +%s)
  kiro-cli chat --agent layout-checker --no-interactive \
    --trust-tools=fs_read,@dwell-sim/list_users,@dwell-sim/simulate,@dwell-sim/compare \
    "Check only $f against the gate at 2100 ms, seeds 1 to 10." \
    > "$OUT_DIR/$name.txt" 2>&1 < /dev/null
  code=$?
  secs=$(( $(date +%s) - start ))
  # Last non-empty line that starts with one of the three allowed forms, markdown marks removed.
  final=$(sed -e 's/[*`]//g' "$OUT_DIR/$name.txt" \
    | grep -E '^(LAYOUT PASS|LAYOUT FAIL|INCOMPLETE)' | tail -n 1)
  [ -z "$final" ] && final="(no final line)"
  printf '%s\t%s\t%s\t%s\n' "$name" "$code" "$secs" "$final" >> "$LOG"
  echo "$name  exit=$code  ${secs}s  $final"
done

total=$(( $(date +%s) - total_start ))
echo
echo "end: $(date)  total: ${total}s"
echo
echo "Summary (from the agents' final lines only)"
count=${#files[@]}
pass=$(awk -F'\t' 'NR>1 && $4 ~ /^LAYOUT PASS:/' "$LOG" | wc -l | tr -d ' ')
# Pick the largest value the agents reported; nothing is calculated.
worst=$(awk -F'\t' 'NR>1 && $4 ~ /^LAYOUT (PASS|FAIL):/ {
    line=$4; sub(/^LAYOUT (PASS|FAIL): /, "", line)
    n=line; sub(/^.* worst /, "", n); sub(/ .*$/, "", n)
    if (best == "" || n+0 > best+0) { best=n; bl=line }
  } END { if (best != "") print bl }' "$LOG")
if [ -n "$worst" ]; then
  echo "Worst reported value: $worst"
else
  echo "Worst reported value: none reported"
fi
echo "LAYOUT PASS lines: $pass of $count"
if [ "$pass" -eq "$count" ]; then
  echo "PASS: all $count layouts gave LAYOUT PASS."
  exit 0
else
  echo "NOT PASS: $((count - pass)) of $count layouts did not give LAYOUT PASS (see $LOG)."
  exit 1
fi
