#!/usr/bin/env node
// pretest:e2e (tech.md, Testing rules): convert each short MP4 face clip in test-media/ (the owner's own
// recordings only, never downloaded faces) to .cache/test-media/<clip>.y4m for Chromium's fake camera:
//   ffmpeg -y -i test-media/<clip>.mp4 -pix_fmt yuv420p .cache/test-media/<clip>.y4m
// No clips: says so and exits 0, and skeleton/test/camera-real.e2e.ts skips. .cache/ is gitignored.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "test-media");
const out = join(root, ".cache/test-media");
const clips = existsSync(src) ? readdirSync(src).filter((f) => f.toLowerCase().endsWith(".mp4")) : [];
if (clips.length === 0) {
  console.log("pretest:e2e: no clips in test-media/, so the real-camera e2e test will skip.");
  process.exit(0);
}
mkdirSync(out, { recursive: true });
for (const clip of clips) {
  const target = join(out, `${basename(clip, ".mp4")}.y4m`);
  const r = spawnSync("ffmpeg", ["-y", "-i", join(src, clip), "-pix_fmt", "yuv420p", target], { stdio: "inherit" });
  if (r.status !== 0) {
    console.error(`pretest:e2e: ffmpeg failed on ${clip}`);
    process.exit(1);
  }
}
console.log(`pretest:e2e: converted ${clips.length} clip(s) into .cache/test-media/.`);
