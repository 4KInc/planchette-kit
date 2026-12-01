#!/usr/bin/env node
// Pre-submission check. Not part of `npm test`: it is meant to fail until the owner has
// deployed and filled in the live URL.
//   npm run check:submission            checks ./README.md
//   node scripts/check-submission.mjs path/to/README.md
// Fails (exit 1) while the live-URL placeholder remains, or when the README lacks a required section.
// Other `TODO(owner)` lines are listed as warnings, so the owner sees what is still open.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PLACEHOLDER = "LIVE_URL TODO(owner)";
// Sections added by polish tasks 3 and 4 (.kiro/specs/polish-2026-11/tasks.md). A heading matches when it
// starts with the name, so "Why 2100 ms: what the simulator found" counts as "Why 2100 ms".
export const REQUIRED_SECTIONS = [
  "One skeleton, two apps",
  "Why 2100 ms",
  "What has and hasn't been tested",
  "What it is not",
];

export function check(readme) {
  const problems = [];
  const warnings = [];
  if (readme.includes(PLACEHOLDER)) problems.push(`README still contains "${PLACEHOLDER}": deploy, then put the live URL on line 2.`);
  const headings = readme.split("\n").filter((l) => /^#{1,6}\s/.test(l)).map((l) => l.replace(/^#+\s*/, "").trim());
  for (const s of REQUIRED_SECTIONS) {
    if (!headings.some((h) => h.startsWith(s))) problems.push(`README has no heading starting "${s}".`);
  }
  readme.split("\n").forEach((line, i) => {
    if (line.includes("TODO(owner)") && !line.includes(PLACEHOLDER)) warnings.push(`README line ${i + 1}: ${line.trim()}`);
  });
  return { problems, warnings };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2] ?? resolve(dirname(fileURLToPath(import.meta.url)), "../README.md");
  const { problems, warnings } = check(readFileSync(file, "utf8"));
  for (const w of warnings) console.warn(`warning: ${w}`);
  for (const p of problems) console.error(`FAIL: ${p}`);
  if (problems.length) process.exit(1);
  console.log("check:submission: ok");
}
