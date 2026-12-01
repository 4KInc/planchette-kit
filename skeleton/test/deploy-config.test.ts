/**
 * The Cloud Run deploy files (deploy/, .gcloudignore, scripts/deploy-cloud-run.sh).
 * The upload must hold only deploy/Dockerfile, deploy/nginx.conf and dist/. Nothing here
 * contains a project ID, account or e-mail address: the project is passed at deploy time.
 */
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../../");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");
const cspOf = (conf: string) => /add_header Content-Security-Policy "([^"]+)" always;/.exec(conf)?.[1] ?? "";

describe(".gcloudignore", () => {
  // .gcloudignore uses .gitignore syntax, so git is the matcher: copy the file into a scratch
  // repo as .gitignore and list the files it does not ignore.
  const scratch = mkdtempSync(join(tmpdir(), "gcloudignore-"));
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  const files = [
    "deploy/Dockerfile", "deploy/nginx.conf", "deploy/smoke/deploy.e2e.ts",
    "dist/index.html", "dist/board/index.html", "dist/seance/index.html",
    "dist/assets/main-abc.js", "dist/mediapipe/vision_wasm_internal.wasm",
    "submission/notes.md", "submission/video/demo.mp4",
    "node_modules/vite/index.js", "apps/board/node_modules/x/index.js",
    ".kiro/steering/product.md", ".kiro/hooks/a.json", ".git-keep/x",
    "README.md", "package.json", "skeleton/src/index.ts", "scripts/deploy-cloud-run.sh",
    "docs/kiro-journal.md", ".env", "test-results/a.txt",
  ];
  for (const f of files) {
    mkdirSync(dirname(join(scratch, f)), { recursive: true });
    writeFileSync(join(scratch, f), "x");
  }
  cpSync(resolve(root, ".gcloudignore"), join(scratch, ".gitignore"));
  spawnSync("git", ["init", "-q"], { cwd: scratch });
  const listed = spawnSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: scratch, encoding: "utf8" });
  const uploaded = listed.stdout.split("\n").filter(Boolean).sort();

  it("uploads only deploy/Dockerfile, deploy/nginx.conf and dist/", () => {
    expect(uploaded).toEqual([
      "deploy/Dockerfile", "deploy/nginx.conf",
      "dist/assets/main-abc.js", "dist/board/index.html", "dist/index.html",
      "dist/mediapipe/vision_wasm_internal.wasm", "dist/seance/index.html",
    ]);
  });

  it("excludes submission/ and node_modules/", () => {
    expect(uploaded.filter((f) => f.startsWith("submission/"))).toEqual([]);
    expect(uploaded.filter((f) => f.includes("node_modules/"))).toEqual([]);
  });

  it("excludes .kiro/, .git and everything else", () => {
    expect(uploaded.filter((f) => f.startsWith(".kiro/") || f.startsWith(".git"))).toEqual([]);
    expect(uploaded).not.toContain("README.md");
    expect(uploaded).not.toContain(".env");
  });
});

describe("deploy/Dockerfile", () => {
  const dockerfile = read("deploy/Dockerfile");
  const code = dockerfile.replace(/#.*$/gm, "");
  it("is based on nginx-unprivileged with an exact version tag, never latest", () => {
    const from = /^FROM\s+(\S+)/m.exec(code)?.[1] ?? "";
    expect(from).toMatch(/^nginxinc\/nginx-unprivileged:\d+\.\d+\.\d+-alpine$/);
  });
  it("copies the built dist/ and the nginx config, and builds nothing in the image", () => {
    expect(code).toMatch(/^COPY deploy\/nginx\.conf \/etc\/nginx\/conf\.d\/default\.conf$/m);
    expect(code).toMatch(/^COPY dist\/ \/usr\/share\/nginx\/html\/$/m);
    expect(code).not.toMatch(/\bnpm\b|\bRUN\b/);
  });
});

describe("deploy/nginx.conf", () => {
  const conf = read("deploy/nginx.conf");
  it("listens on 8080 and routes the three pages to their index.html", () => {
    expect(conf).toMatch(/listen 8080;/);
    expect(conf).toMatch(/index index\.html;/);
    expect(conf).toMatch(/try_files \$uri \$uri\/index\.html =404;/);
  });
  it("sets MIME types for .wasm, .task, .tflite and .mjs", () => {
    expect(conf).toMatch(/application\/wasm\s+wasm;/);
    expect(conf).toMatch(/application\/octet-stream\s+task tflite;/);
    expect(conf).toMatch(/text\/javascript\s+js mjs;/);
  });
  it("gzips text, js, css and wasm", () => {
    expect(conf).toMatch(/gzip on;/);
    const types = /gzip_types ([^;]+);/.exec(conf)?.[1] ?? "";
    for (const t of ["text/plain", "text/css", "text/javascript", "application/wasm"]) expect(types).toContain(t);
  });
  it("caches /assets/ for a year and sends HTML with no-cache", () => {
    expect(conf).toMatch(/location \/assets\/ \{[^}]*expires 1y;/);
    expect(conf).toMatch(/\n  expires -1;/);
  });
  it("sets the four security headers, with add_header only at server level", () => {
    expect(conf).toMatch(/add_header Permissions-Policy "camera=\(self\), microphone=\(\), geolocation=\(\)" always;/);
    expect(conf).toMatch(/add_header X-Content-Type-Options "nosniff" always;/);
    expect(conf).toMatch(/add_header Referrer-Policy "no-referrer" always;/);
    const csp = cspOf(conf);
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(csp).not.toMatch(/\*|https?:|data:|blob:|unsafe-inline|(?<!wasm-)unsafe-eval/);
    // A location with its own add_header would drop the server-level ones.
    expect(conf.slice(conf.indexOf("\n  location "))).not.toMatch(/add_header/);
  });
  it("repeats every directive of the pages' own <meta> CSP", () => {
    const csp = cspOf(conf);
    for (const page of ["index.html", "demo/index.html", "board/index.html", "seance/index.html", "simulator/index.html"]) {
      const meta = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(read(page))?.[1] ?? "";
      expect(meta).not.toBe("");
      for (const directive of meta.split(";").map((d) => d.trim())) expect(csp).toContain(directive);
    }
  });
});

describe("scripts/deploy-cloud-run.sh", () => {
  const path = resolve(root, "scripts/deploy-cloud-run.sh");
  const script = read("scripts/deploy-cloud-run.sh");
  it("fails before building when PROJECT is unset", () => {
    const env = { ...process.env };
    delete env.PROJECT;
    const r = spawnSync("bash", [path], { env, encoding: "utf8" });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("PROJECT");
    expect(r.stdout).not.toContain("vite");
  });
  it("defaults REGION to us-central1 and runs the deploy command with the given flags", () => {
    expect(script).toContain('REGION="${REGION:-us-central1}"');
    expect(script).toMatch(/^npm run build$/m);
    for (const flag of [
      "gcloud run deploy", "--source .", '--region "$REGION"', '--project "$PROJECT"', "--allow-unauthenticated",
      "--port 8080", "--min-instances 0", "--max-instances 2", "--memory 256Mi",
    ]) expect(script).toContain(flag);
    expect(script).toContain('SERVICE="planchette-kit"');
  });
  it("is executable", () => {
    expect(statSync(path).mode & 0o111).not.toBe(0);
  });
});

describe("scripts/deploy-cloud-run.sh, dry run with stub npm and gcloud", () => {
  // The script is copied into a scratch repo and run with stub `npm` and `gcloud` programs, so no
  // build runs and nothing leaves this machine. The gcloud stub records the folder it was run in.
  const scratch = mkdtempSync(join(tmpdir(), "deploy-dry-"));
  const bin = join(scratch, "bin");
  const repo = join(scratch, "repo");
  const log = join(scratch, "gcloud.log");
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));
  mkdirSync(bin);
  mkdirSync(join(repo, "scripts"), { recursive: true });
  mkdirSync(join(repo, "deploy"));
  mkdirSync(join(repo, "dist/assets"), { recursive: true });
  cpSync(resolve(root, "scripts/deploy-cloud-run.sh"), join(repo, "scripts/deploy-cloud-run.sh"));
  cpSync(resolve(root, "deploy/Dockerfile"), join(repo, "deploy/Dockerfile"));
  cpSync(resolve(root, "deploy/nginx.conf"), join(repo, "deploy/nginx.conf"));
  writeFileSync(join(repo, "dist/index.html"), "<html></html>");
  writeFileSync(join(repo, "dist/assets/a.js"), "x");
  writeFileSync(join(repo, "README.md"), "must not be staged");
  writeFileSync(join(bin, "npm"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  writeFileSync(
    join(bin, "gcloud"),
    `#!/bin/sh
if [ "$2" = "deploy" ]; then
  { echo "ARGS $*"; echo "PWD $PWD"; (cd "$PWD" && find . -type f | sort | sed 's/^/FILE /'); } >> "${log}"
else
  echo "https://example.invalid"
fi
`,
    { mode: 0o755 },
  );
  const run = (env: Record<string, string | undefined>) =>
    spawnSync("bash", [join(repo, "scripts/deploy-cloud-run.sh")], {
      env: { PATH: `${bin}:/usr/bin:/bin`, HOME: scratch, ...env },
      encoding: "utf8",
    });
  it("stops without calling gcloud when PROJECT is unset", () => {
    const r = run({});
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("PROJECT");
    expect(() => statSync(log)).toThrow();
  });
  it("stops when the build leaves no dist/index.html", () => {
    rmSync(join(repo, "dist/index.html"));
    const r = run({ PROJECT: "p" });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("dist/index.html");
    expect(() => statSync(log)).toThrow();
    writeFileSync(join(repo, "dist/index.html"), "<html></html>");
  });
  it("runs gcloud in a staged folder with Dockerfile, deploy/nginx.conf and dist/ only", () => {
    const r = run({ PROJECT: "p" });
    expect(r.status).toBe(0);
    const out = readFileSync(log, "utf8");
    expect(out).toContain("ARGS run deploy planchette-kit --source . --region us-central1 --project p");
    expect(out).not.toContain(`PWD ${repo}`);
    const files = out.split("\n").filter((l) => l.startsWith("FILE ")).map((l) => l.slice(5));
    expect(files).toEqual(["./Dockerfile", "./deploy/nginx.conf", "./dist/assets/a.js", "./dist/index.html"]);
  });
});
describe("no project ID, account or e-mail in the deploy files", () => {
  for (const f of [".gcloudignore", "deploy/Dockerfile", "deploy/nginx.conf", "scripts/deploy-cloud-run.sh", "deploy/smoke/playwright.config.ts"]) {
    it(f, () => {
      const text = read(f);
      expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
      expect(text).not.toMatch(/gcloud (config|auth)/);
      expect(text).not.toMatch(/\b[a-z]+-[a-z]+-\d{6,}(-[a-z0-9]+)?\b/); // project-ID shape, word-word-123456
    });
  }
});
