import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  ensureContainedPath,
  findCaseCollisions,
  normalizeRelativePath,
} from "../support/safe-files.mjs";
test("normalizeRelativePath rejects traversal, absolute paths, Windows drives, and null bytes", () => {
  for (const bad of [
    "",
    "../secret",
    "a/../../b",
    "/etc/passwd",
    "\\Windows\\System32",
    "C:\\Users\\test",
    "a/b\0c",
  ]) {
    assert.equal(normalizeRelativePath(bad).ok, false, `Should reject: ${bad}`);
  }
});

test("ensureContainedPath rejects symlink escapes inside install target", () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "dw-escape-proj-"));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "dw-escape-out-"));
  try {
    fs.mkdirSync(path.join(project, ".agents"), { recursive: true });
    fs.symlinkSync(
      outside,
      path.join(project, ".agents/skills"),
      process.platform === "win32" ? "junction" : undefined
    );

    const check = ensureContainedPath(project, ".agents/skills/dw-start/SKILL.md");
    assert.equal(check.ok, false);
    assert.match(check.error, /escapes root/);

  } finally {
    fs.rmSync(project, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test("findCaseCollisions flags case-only path collisions for Windows/macOS safety", () => {
  const cols = findCaseCollisions([
    "skills/dw-start/SKILL.md",
    "skills/dw-start/skill.md",
  ]);
  assert.equal(cols.length, 1);
  assert.equal(cols[0].existing, "skills/dw-start/SKILL.md");
  assert.equal(cols[0].duplicate, "skills/dw-start/skill.md");
});
