import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface PackageJson {
  private?: boolean;
  engines?: { node?: string };
  bin?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

function readJson(relative: string): PackageJson {
  const url = new URL(relative, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")) as PackageJson;
}

const pkg = readJson("../package.json");
const rootPkg = readJson("../../../package.json");
const skeleton = readJson("../../../skeleton/package.json");

describe("dwell-sim-mcp package.json", () => {
  it("pins every dependency to an exact version, the kit included", () => {
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const [name, version] of Object.entries(all)) {
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
      expect(version, name).not.toMatch(/[\^~<>=*x|\s]/);
    }
  });

  it("uses the same fast-check, vitest and typescript versions as the skeleton", () => {
    for (const name of ["fast-check", "vitest", "typescript"]) {
      expect(pkg.devDependencies?.[name], name).toBeDefined();
      expect(pkg.devDependencies?.[name], name).toBe(skeleton.devDependencies?.[name]);
    }
  });

  it("pins @types/node to the exact version of the root package.json", () => {
    const version = pkg.devDependencies?.["@types/node"];
    expect(version).toBeDefined();
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(version).toBe(rootPkg.devDependencies?.["@types/node"]);
  });
  it("requires Node 20 or newer", () => {
    const range = pkg.engines?.node ?? "";
    const match = /^>=\s*(\d+)/.exec(range);
    expect(match, range).not.toBeNull();
    expect(Number(match?.[1])).toBeGreaterThanOrEqual(20);
  });

  it("is published to npm as a public package", () => {
    expect(pkg.private).toBeUndefined();
    expect((pkg as { publishConfig?: unknown }).publishConfig).toEqual({ access: "public" });
  });

  it("exposes the server through bin", () => {
    expect(pkg.bin?.["dwell-sim-mcp"]).toBe("dist/server.js");
  });
});
