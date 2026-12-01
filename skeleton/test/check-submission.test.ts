/**
 * scripts/check-submission.mjs: fails while the live-URL placeholder remains or a required README
 * section is missing. (The script itself is not run by `npm test`; its logic is tested here.)
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs script without type declarations
import { check, REQUIRED_SECTIONS } from "../../scripts/check-submission.mjs";

const full = (live: string) => `# Planchette Kit\n${live}\n` + (REQUIRED_SECTIONS as string[]).map((s) => `## ${s}\n`).join("");
describe("check-submission", () => {
  it("flags the placeholder", () => {
    expect(check(full("Live: LIVE_URL TODO(owner)")).problems.join()).toContain("LIVE_URL TODO(owner)");
  });
  it("passes with a URL and every section", () => {
    expect(check(full("Live: https://example.invalid")).problems).toEqual([]);
  });
  it("flags each missing section", () => {
    const { problems } = check("# Planchette Kit\nLive: https://example.invalid\n");
    expect(problems).toHaveLength((REQUIRED_SECTIONS as string[]).length);
  });
  it("matches a heading by its start, at any level", () => {
    const readme = "# P\nLive: https://example.invalid\n## One skeleton, two apps\n## Why 2100 ms: what the simulator found\n### What has and hasn't been tested\n## What it is not\n";
    expect(check(readme).problems).toEqual([]);
  });
  it("the repository README has every required section (only the live URL is missing until deploy)", () => {
    const readme = readFileSync(resolve(import.meta.dirname, "../../README.md"), "utf8");
    expect(check(readme).problems.filter((p: string) => !p.includes("LIVE_URL"))).toEqual([]);
  });
  it("lists other TODO(owner) lines as warnings only", () => {
    const r = check(full("Live: https://example.invalid") + "Expert review: TODO(owner)\n");
    expect(r.problems).toEqual([]);
    expect(r.warnings).toHaveLength(1);
  });
  it("exits 1 from the command line while the placeholder remains", () => {
    const dir = mkdtempSync(join(tmpdir(), "chk-"));
    try {
      writeFileSync(join(dir, "README.md"), full("Live: LIVE_URL TODO(owner)"));
      const r = spawnSync("node", [resolve(import.meta.dirname, "../../scripts/check-submission.mjs"), join(dir, "README.md")], { encoding: "utf8" });
      expect(r.status).toBe(1);
      writeFileSync(join(dir, "README.md"), full("Live: https://example.invalid"));
      expect(spawnSync("node", [resolve(import.meta.dirname, "../../scripts/check-submission.mjs"), join(dir, "README.md")], { encoding: "utf8" }).status).toBe(0);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
