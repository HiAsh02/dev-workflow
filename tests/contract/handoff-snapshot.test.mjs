import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sha256File } from "../support/safe-files.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const scriptEn = path.join(repoRoot, "skills/dw-handoff/scripts/handoff-snapshot.mjs");
const scriptZh = path.join(repoRoot, "locales/zh-CN/skills/dw-handoff/scripts/handoff-snapshot.mjs");
const templateEn = path.join(repoRoot, "skills/dw-handoff/references/handoff-template.md");
const templateZh = path.join(repoRoot, "locales/zh-CN/skills/dw-handoff/references/handoff-template.md");

function makeGitRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dw-handoff-snap-"));
  const runGit = (args) => {
    const r = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    assert.equal(r.status, 0, `git ${args.join(" ")} failed: ${r.stderr || r.stdout}`);
    return r.stdout.trim();
  };
  runGit(["init", "-q", "-b", "main"]);
  runGit(["config", "user.name", "Test User"]);
  runGit(["config", "user.email", "test@example.com"]);
  fs.writeFileSync(path.join(dir, "app.js"), "console.log('v1');\n", "utf8");
  fs.writeFileSync(path.join(dir, "other.js"), "console.log('other');\n", "utf8");
  runGit(["add", "app.js", "other.js"]);
  runGit(["commit", "-q", "-m", "initial commit"]);
  return { dir, runGit };
}

function runHelper(args) {
  return spawnSync(process.execPath, [scriptEn, ...args], { encoding: "utf8" });
}

test("handoff-snapshot.mjs mirrors identically between en and zh-CN and templates exist", () => {
  assert.equal(fs.existsSync(scriptEn), true);
  assert.equal(fs.existsSync(scriptZh), true);
  assert.equal(sha256File(scriptEn), sha256File(scriptZh));
  assert.equal(fs.existsSync(templateEn), true);
  assert.equal(fs.existsSync(templateZh), true);
  assert.match(fs.readFileSync(templateEn, "utf8"), /<!-- handoff-snapshot:v1 -->/);
  assert.match(fs.readFileSync(templateZh, "utf8"), /<!-- handoff-snapshot:v1 -->/);
});

test("snapshot captures branch, HEAD, writable SHA-256, non-existent file, and undeclared dirty files", () => {
  const { dir } = makeGitRepo();
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "dw-handoff-out-"));
  try {
    const appPath = path.join(dir, "app.js");
    const newPath = path.join(dir, "planned-new.js");
    fs.writeFileSync(path.join(dir, "other.js"), "console.log('dirty');\n", "utf8");
    fs.writeFileSync(path.join(dir, "untracked-note.txt"), "keep away\n", "utf8");

    const mdRes = runHelper(["snapshot", "--repo", dir, "--writable", appPath, "--writable", newPath]);
    assert.equal(mdRes.status, 0, mdRes.stderr);
    assert.match(mdRes.stdout, /<!-- handoff-snapshot:v1 -->/);
    assert.match(mdRes.stdout, /<!-- \/handoff-snapshot -->/);
    assert.match(mdRes.stdout, /`non-existent`/);
    assert.match(mdRes.stdout, /other\.js/);
    assert.match(mdRes.stdout, /untracked-note\.txt/);

    const jsonRes = runHelper([
      "snapshot",
      "--repo",
      dir,
      "--writable",
      appPath,
      "--writable",
      newPath,
      "--json",
    ]);
    assert.equal(jsonRes.status, 0, jsonRes.stderr);
    const snap = JSON.parse(jsonRes.stdout);
    assert.equal(snap.repos.length, 1);
    assert.equal(snap.repos[0].branch, "main");
    assert.match(snap.repos[0].head, /^[0-9a-f]{40}$/);
    const appEntry = snap.writable.find((w) => path.resolve(w.path) === path.resolve(appPath));
    assert.equal(appEntry.sha256, sha256File(appPath));
    assert.equal(path.resolve(appEntry.repo), path.resolve(dir));
    const newEntry = snap.writable.find((w) => path.resolve(w.path) === path.resolve(newPath));
    assert.equal(newEntry.sha256, "non-existent");
    const avoidPaths = snap.undeclared_dirty_avoid.map((a) => a.path).sort();
    assert.deepEqual(avoidPaths, ["other.js", "untracked-note.txt"]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test("verify handles OK, file SHA drift, non-existent appearing, HEAD drift, new undeclared dirty, and INVALID", () => {
  const { dir, runGit } = makeGitRepo();
  const handoffDir = fs.mkdtempSync(path.join(os.tmpdir(), "dw-handoff-file-"));
  try {
    const appPath = path.join(dir, "app.js");
    const plannedPath = path.join(dir, "planned.js");
    const handoffPath = path.join(handoffDir, "HANDOFF.md");

    const snap = runHelper(["snapshot", "--repo", dir, "--writable", appPath, "--writable", plannedPath]);
    assert.equal(snap.status, 0, snap.stderr);
    fs.writeFileSync(handoffPath, `# Test Handoff\n\n${snap.stdout}\n`, "utf8");

    // 1. Clean match -> exit 0, OK
    const okRes = runHelper(["verify", handoffPath, "--json"]);
    assert.equal(okRes.status, 0, okRes.stderr);
    assert.equal(JSON.parse(okRes.stdout).status, "OK");

    // 2. New undeclared dirty file -> still OK (exit 0) but listed under undeclared_dirty_avoid
    fs.writeFileSync(path.join(dir, "colleague.txt"), "wip\n", "utf8");
    const avoidRes = runHelper(["verify", handoffPath, "--json"]);
    assert.equal(avoidRes.status, 0, avoidRes.stderr);
    const avoidJson = JSON.parse(avoidRes.stdout);
    assert.equal(avoidJson.status, "OK");
    assert.ok(avoidJson.undeclared_dirty_avoid.some((x) => x.path === "colleague.txt"));

    // 3. Declared writable file modified -> exit 1, file DRIFT
    fs.writeFileSync(appPath, "console.log('v2-modified');\n", "utf8");
    const fileDrift = runHelper(["verify", handoffPath, "--json"]);
    assert.equal(fileDrift.status, 1, fileDrift.stdout);
    const fdJson = JSON.parse(fileDrift.stdout);
    assert.equal(fdJson.status, "DRIFT");
    const fdApp = fdJson.files.find((f) => path.resolve(f.path) === path.resolve(appPath));
    assert.equal(fdApp.status, "DRIFT");
    assert.equal(fdApp.writable_allowed, false);
    assert.equal(fdApp.freeze_scope, "file");
    const fdPlanned = fdJson.files.find((f) => path.resolve(f.path) === path.resolve(plannedPath));
    assert.equal(fdPlanned.status, "OK");
    assert.equal(fdPlanned.writable_allowed, true);

    // 4. Declared non-existent file unexpectedly created -> exit 1, file DRIFT
    fs.writeFileSync(appPath, "console.log('v1');\n", "utf8");
    fs.writeFileSync(plannedPath, "console.log('surprise');\n", "utf8");
    const appearDrift = runHelper(["verify", handoffPath, "--json"]);
    assert.equal(appearDrift.status, 1);
    const adJson = JSON.parse(appearDrift.stdout);
    const adPlanned = adJson.files.find((f) => path.resolve(f.path) === path.resolve(plannedPath));
    assert.equal(adPlanned.status, "DRIFT");
    assert.match(adPlanned.reason, /non-existent/i);

    // 5. Repo HEAD drift -> exit 1, repo DRIFT
    fs.rmSync(plannedPath);
    fs.writeFileSync(path.join(dir, "extra.js"), "export const x = 1;\n", "utf8");
    runGit(["add", "extra.js"]);
    runGit(["commit", "-q", "-m", "advance HEAD"]);
    const headDrift = runHelper(["verify", handoffPath, "--json"]);
    assert.equal(headDrift.status, 1);
    const hdJson = JSON.parse(headDrift.stdout);
    assert.equal(hdJson.repos[0].status, "DRIFT");
    assert.equal(hdJson.repos[0].freeze_scope, "repo");

    // 6. Missing/corrupt snapshot block -> exit 2, INVALID
    const badPath = path.join(handoffDir, "BAD.md");
    fs.writeFileSync(badPath, "# No snapshot here\n", "utf8");
    const badRes = runHelper(["verify", badPath, "--json"]);
    assert.equal(badRes.status, 2);
    const badJson = JSON.parse(badRes.stdout);
    assert.equal(badJson.status, "INVALID");
    assert.equal(badJson.freeze_scope, "all");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(handoffDir, { recursive: true, force: true });
  }
});

test("allocate-path creates collision-free timestamped paths without symlinks", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dw-handoff-alloc-"));
  try {
    const r1 = runHelper(["allocate-path", "--dir", dir, "--topic", "Auth Race Fix!"]);
    assert.equal(r1.status, 0, r1.stderr);
    const p1 = r1.stdout.trim();
    assert.match(path.basename(p1), /^\d{4}-\d{2}-\d{2}-\d{4}-auth-race-fix\.md$/);
    fs.writeFileSync(p1, "first\n", "utf8");

    const r2 = runHelper(["allocate-path", "--dir", dir, "--topic", "Auth Race Fix!"]);
    assert.equal(r2.status, 0, r2.stderr);
    const p2 = r2.stdout.trim();
    assert.notEqual(p1, p2);
    assert.match(path.basename(p2), /^\d{4}-\d{2}-\d{2}-\d{4}-auth-race-fix-[0-9a-f]{4}\.md$/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("snapshot rejects directory targets and missing/duplicate arguments cleanly", () => {
  const { dir } = makeGitRepo();
  try {
    const noArgs = runHelper(["snapshot"]);
    assert.equal(noArgs.status, 2);

    const dirTarget = runHelper(["snapshot", "--repo", dir, "--writable", dir]);
    assert.equal(dirTarget.status, 2);
    assert.match(dirTarget.stderr, /directory/i);

    const dupRepo = runHelper(["snapshot", "--repo", dir, "--repo", dir]);
    assert.equal(dupRepo.status, 2);
    assert.match(dupRepo.stderr, /duplicate/i);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
