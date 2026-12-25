#!/usr/bin/env node
/**
 * Cross-platform single-ledger handoff snapshot generator, strict verifier,
 * and collision-free path allocator (zero external dependencies, Node >= 22).
 *
 * Subcommands:
 *   snapshot --repo <dir> [--repo <dir2> ...] [--writable <file> ...] [--json]
 *   verify <handoff-file> [--json]
 *   allocate-path --dir <dir> --topic <slug>
 */

import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SNAPSHOT_OPEN_RE = /<!--\s*handoff-snapshot:([^\s>]+)\s*-->/g;
const SNAPSHOT_CLOSE_RE = /<!--\s*\/handoff-snapshot\s*-->/g;
const HEX_SHA256_RE = /^[0-9a-f]{64}$/i;
const HEX_COMMIT_RE = /^[0-9a-f]{7,40}$/i;
const NON_EXISTENT = "non-existent";
const EXTERNAL_REPO_TAGS = new Set(["external", "none"]);

function isWin() {
  return process.platform === "win32";
}

function normForCompare(p) {
  const resolved = path.resolve(p);
  return isWin() ? resolved.toLowerCase() : resolved;
}

function toPosixRelative(fromDir, toPath) {
  return path.relative(fromDir, toPath).split(path.sep).join("/");
}

function isInsideRoot(targetPath, rootPath) {
  const rel = path.relative(normForCompare(rootPath), normForCompare(targetPath));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function resolveRealInside(targetPath, rootPath) {
  let realRoot;
  try {
    realRoot = fs.realpathSync(rootPath);
  } catch {
    return { ok: false, reason: `cannot resolve repo root: ${rootPath}` };
  }

  let probe = path.resolve(targetPath);
  const missingTail = [];
  while (!fs.existsSync(probe)) {
    let lstat;
    try {
      lstat = fs.lstatSync(probe);
      if (lstat.isSymbolicLink()) {
        return { ok: false, reason: `broken symlink: ${probe}` };
      }
    } catch {
      // Truly missing segment; keep walking upward.
    }
    const parent = path.dirname(probe);
    if (parent === probe) {
      return { ok: false, reason: `no existing ancestor directory for: ${targetPath}` };
    }
    missingTail.unshift(path.basename(probe));
    probe = parent;
  }

  let realBase;
  try {
    realBase = fs.realpathSync(probe);
  } catch (err) {
    return { ok: false, reason: `cannot resolve path ancestor ${probe}: ${err.message}` };
  }

  const realFull = missingTail.length > 0 ? path.join(realBase, ...missingTail) : realBase;
  if (!isInsideRoot(realFull, realRoot)) {
    return {
      ok: false,
      reason: `path escapes declared repository root (${rootPath}): ${targetPath}`,
    };
  }
  return { ok: true, resolvedPath: realFull };
}

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  const data = fs.readFileSync(filePath);
  hash.update(data);
  return hash.digest("hex");
}

function probeFileState(filePath) {
  const abs = path.resolve(filePath);
  let lstat = null;
  try {
    lstat = fs.lstatSync(abs);
  } catch (err) {
    if (err && err.code === "ENOENT") {
      // Verify nearest existing ancestor is readable/accessible.
      let parent = path.dirname(abs);
      while (!fs.existsSync(parent)) {
        const up = path.dirname(parent);
        if (up === parent) break;
        parent = up;
      }
      try {
        fs.accessSync(parent, fs.constants.R_OK);
      } catch (accessErr) {
        return { kind: "error", value: `permission denied inspecting ancestor ${parent}: ${accessErr.message}` };
      }
      return { kind: "missing", value: NON_EXISTENT };
    }
    return { kind: "error", value: `stat failed for ${abs}: ${err.message}` };
  }

  if (lstat.isSymbolicLink() && !fs.existsSync(abs)) {
    return { kind: "error", value: `broken symlink: ${abs}` };
  }

  let stat;
  try {
    stat = fs.statSync(abs);
  } catch (err) {
    return { kind: "error", value: `stat failed for ${abs}: ${err.message}` };
  }

  if (stat.isDirectory()) {
    return { kind: "error", value: `path is a directory, not a regular file: ${abs}` };
  }
  if (!stat.isFile()) {
    return { kind: "error", value: `path is not a regular file: ${abs}` };
  }

  try {
    return { kind: "sha256", value: sha256File(abs) };
  } catch (err) {
    return { kind: "error", value: `failed reading ${abs}: ${err.message}` };
  }
}

function runGit(repoDir, args) {
  const res = spawnSync("git", ["--no-optional-locks", "-C", repoDir, ...args], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (res.error) {
    return { ok: false, error: `git spawn failed: ${res.error.message}` };
  }
  if (res.status !== 0) {
    return { ok: false, error: (res.stderr || res.stdout || `exit ${res.status}`).trim() };
  }
  return { ok: true, stdout: res.stdout };
}

function gitBatchInfo(repoPath) {
  const resolved = path.resolve(repoPath);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    return { ok: false, error: `repo directory missing: ${resolved}` };
  }
  const br = runGit(resolved, ["rev-parse", "--abbrev-ref", "HEAD"]);
  if (!br.ok) return { ok: false, error: `git rev-parse branch failed (${resolved}): ${br.error}` };
  const hd = runGit(resolved, ["rev-parse", "HEAD"]);
  if (!hd.ok) return { ok: false, error: `git rev-parse HEAD failed (${resolved}): ${hd.error}` };
  const branch = br.stdout.trim();
  const head = hd.stdout.trim();
  if (!branch || !head) {
    return { ok: false, error: `unexpected git rev-parse output for ${resolved}` };
  }
  const st = runGit(resolved, ["status", "--porcelain=v1", "-z", "-uall"]);
  if (!st.ok) return { ok: false, error: `git status failed (${resolved}): ${st.error}` };

  const dirty = new Map();
  const tokens = st.stdout.split("\0");
  let idx = 0;
  while (idx < tokens.length) {
    const entry = tokens[idx];
    idx += 1;
    if (entry.length < 4) continue;
    const rawXy = entry.slice(0, 2);
    const code = rawXy.trim() || "M";
    const rel = entry.slice(3).replace(/\\/g, "/");
    if (rawXy.includes("R") || rawXy.includes("C")) {
      // In porcelain -z mode, rename/copy carries the original path as the next token.
      idx += 1;
    }
    dirty.set(rel, code);
  }

  return {
    ok: true,
    info: {
      repo: resolved,
      branch,
      head,
      dirty: Object.fromEntries([...dirty.entries()].sort(([a], [b]) => a.localeCompare(b, "en"))),
      status_label: dirty.size === 0 ? "clean" : `dirty (${dirty.size})`,
    },
  };
}

function matchEnclosingRepo(filePath, repoPaths) {
  let best = null;
  let bestLen = -1;
  for (const repo of repoPaths) {
    if (isInsideRoot(filePath, repo)) {
      const len = normForCompare(repo).length;
      if (len > bestLen) {
        best = repo;
        bestLen = len;
      }
    }
  }
  return best;
}

function stripMdCell(cell) {
  const s = cell.trim();
  if (s.length >= 2 && s.startsWith("`") && s.endsWith("`")) {
    return s.slice(1, -1).trim();
  }
  return s;
}

function splitMdRow(line) {
  let text = line.trim();
  if (text.startsWith("|")) text = text.slice(1);
  if (text.endsWith("|")) text = text.slice(0, -1);
  return text.split("|").map((c) => c.trim());
}

function isSepRow(cells) {
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c.trim()));
}

function escapeMdCell(value) {
  return String(value).replace(/\|/g, "\\|");
}

function formatSnapshotMarkdown(snapshot) {
  const lines = ["<!-- handoff-snapshot:v1 -->", "### Repositories", "| Repo | Branch | HEAD | Worktree |", "|---|---|---|---|"];
  for (const r of snapshot.repos) {
    lines.push(
      `| \`${escapeMdCell(r.repo)}\` | \`${escapeMdCell(r.branch)}\` | \`${escapeMdCell(r.head)}\` | \`${escapeMdCell(r.status_label)}\` |`
    );
  }
  lines.push("", "### Writable Ownership", "| File | Repo | SHA-256 | Intent |", "|---|---|---|---|");
  if (snapshot.writable.length === 0) {
    lines.push("| _(none)_ | `-` | `-` | `-` |");
  } else {
    for (const w of snapshot.writable) {
      lines.push(
        `| \`${escapeMdCell(w.path)}\` | \`${escapeMdCell(w.repo)}\` | \`${escapeMdCell(w.sha256)}\` | ${escapeMdCell(w.intent || "TBD")} |`
      );
    }
  }
  lines.push("", "### Undeclared Dirty Files (Avoid)");
  if (snapshot.undeclared_dirty_avoid.length === 0) {
    lines.push("- _(none)_");
  } else {
    for (const item of snapshot.undeclared_dirty_avoid) {
      lines.push(`- \`${escapeMdCell(item.path)}\` (\`${escapeMdCell(item.git)}\`) [repo: \`${escapeMdCell(item.repo)}\`]`);
    }
  }
  lines.push("<!-- /handoff-snapshot -->");
  return lines.join("\n");
}

export function createSnapshot({ repos = [], writable = [] }) {
  if (repos.length === 0 && writable.length === 0) {
    return { ok: false, error: "pass at least one --repo or --writable" };
  }

  const repoInfos = [];
  const repoPaths = [];
  const seenRepos = new Set();
  for (const r of repos) {
    const abs = path.resolve(r);
    const key = normForCompare(abs);
    if (seenRepos.has(key)) {
      return { ok: false, error: `duplicate --repo path: ${abs}` };
    }
    seenRepos.add(key);
    const res = gitBatchInfo(abs);
    if (!res.ok) return { ok: false, error: res.error };
    repoInfos.push(res.info);
    repoPaths.push(res.info.repo);
  }

  const writableRows = [];
  const declaredRelByRepo = new Map(repoInfos.map((info) => [normForCompare(info.repo), new Set()]));
  const seenWritable = new Set();
  for (const w of writable) {
    const abs = path.resolve(w);
    const key = normForCompare(abs);
    if (seenWritable.has(key)) {
      return { ok: false, error: `duplicate --writable path: ${abs}` };
    }
    seenWritable.add(key);

    const enclosing = matchEnclosingRepo(abs, repoPaths);
    let repoLabel = "external";
    if (enclosing !== null) {
      const check = resolveRealInside(abs, enclosing);
      if (!check.ok) return { ok: false, error: check.reason };
      repoLabel = enclosing;
      const relPosix = toPosixRelative(enclosing, abs);
      declaredRelByRepo.get(normForCompare(enclosing)).add(isWin() ? relPosix.toLowerCase() : relPosix);
    }

    const state = probeFileState(abs);
    if (state.kind === "error") {
      return { ok: false, error: state.value };
    }

    writableRows.push({
      path: abs,
      repo: repoLabel,
      sha256: state.value,
      intent: "TBD",
    });
  }

  const undeclaredDirtyAvoid = [];
  for (const info of repoInfos) {
    const declared = declaredRelByRepo.get(normForCompare(info.repo));
    for (const [rel, code] of Object.entries(info.dirty)) {
      const cmp = isWin() ? rel.toLowerCase() : rel;
      if (!declared.has(cmp)) {
        undeclaredDirtyAvoid.push({ repo: info.repo, path: rel, git: code });
      }
    }
  }

  return {
    ok: true,
    snapshot: {
      version: "v1",
      repos: repoInfos.map(({ repo, branch, head, status_label }) => ({
        repo,
        branch,
        head,
        status_label,
      })),
      writable: writableRows,
      undeclared_dirty_avoid: undeclaredDirtyAvoid,
    },
  };
}

function parseTableSection(lines, headingPrefix) {
  const startIdx = lines.findIndex((ln) => ln.trim().toLowerCase() === headingPrefix.toLowerCase());
  if (startIdx === -1) return { found: false, rows: [] };
  const rows = [];
  let sawHeader = false;
  let sawSep = false;
  for (let i = startIdx + 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) {
      if (sawSep) break;
      continue;
    }
    if (line.startsWith("### ") || line.startsWith("## ")) break;
    if (!line.startsWith("|")) {
      return { found: true, error: `unexpected non-table line under ${headingPrefix}: ${line}` };
    }
    const cells = splitMdRow(line);
    if (!sawHeader) {
      sawHeader = true;
      continue;
    }
    if (!sawSep) {
      if (!isSepRow(cells)) {
        return { found: true, error: `missing markdown separator row under ${headingPrefix}` };
      }
      sawSep = true;
      continue;
    }
    rows.push(cells.map(stripMdCell));
  }
  if (!sawHeader || !sawSep) {
    return { found: true, error: `incomplete markdown table under ${headingPrefix}` };
  }
  return { found: true, rows };
}

function parseSnapshotBlock(markdown) {
  const opens = [...markdown.matchAll(SNAPSHOT_OPEN_RE)];
  const closes = [...markdown.matchAll(SNAPSHOT_CLOSE_RE)];
  if (opens.length !== 1 || closes.length !== 1) {
    return {
      ok: false,
      error: `expected exactly 1 <!-- handoff-snapshot:v1 --> block (found open=${opens.length}, close=${closes.length})`,
    };
  }
  const version = opens[0][1];
  if (version !== "v1") {
    return { ok: false, error: `unsupported snapshot version '${version}' (expected 'v1')` };
  }
  const start = opens[0].index + opens[0][0].length;
  const end = closes[0].index;
  if (end <= start) {
    return { ok: false, error: "snapshot closing marker precedes opening marker" };
  }
  const inner = markdown.slice(start, end);
  const lines = inner.split(/\r?\n/);

  const reposTbl = parseTableSection(lines, "### Repositories");
  if (!reposTbl.found || reposTbl.error) {
    return { ok: false, error: reposTbl.error || "missing '### Repositories' table in snapshot" };
  }
  const repos = [];
  for (const cells of reposTbl.rows) {
    if (cells.length < 3) {
      return { ok: false, error: `invalid repository row in snapshot: ${JSON.stringify(cells)}` };
    }
    const [repo, branch, head] = cells;
    if (!repo || !branch || !HEX_COMMIT_RE.test(head)) {
      return { ok: false, error: `invalid repository entry (repo='${repo}', branch='${branch}', head='${head}')` };
    }
    repos.push({ repo, branch, head });
  }

  const writeTbl = parseTableSection(lines, "### Writable Ownership");
  if (!writeTbl.found || writeTbl.error) {
    return { ok: false, error: writeTbl.error || "missing '### Writable Ownership' table in snapshot" };
  }
  const writable = [];
  for (const cells of writeTbl.rows) {
    if (cells.length < 3) {
      return { ok: false, error: `invalid writable row in snapshot: ${JSON.stringify(cells)}` };
    }
    const [filePath, repo, sha256] = cells;
    if (filePath === "_(none)_") continue;
    if (!filePath || !repo) {
      return { ok: false, error: `invalid writable entry: ${JSON.stringify(cells)}` };
    }
    if (sha256 !== NON_EXISTENT && !HEX_SHA256_RE.test(sha256)) {
      return { ok: false, error: `invalid SHA-256 '${sha256}' for '${filePath}'` };
    }
    writable.push({ path: filePath, repo, sha256: sha256 === NON_EXISTENT ? NON_EXISTENT : sha256.toLowerCase() });
  }

  return { ok: true, repos, writable };
}

export function verifyHandoffFile(handoffFile) {
  const absHandoff = path.resolve(handoffFile);
  if (!fs.existsSync(absHandoff) || !fs.statSync(absHandoff).isFile()) {
    return {
      exitCode: 2,
      report: {
        status: "INVALID",
        freeze_scope: "all",
        reason: `handoff file not found: ${absHandoff}`,
        repos: [],
        files: [],
        undeclared_dirty_avoid: [],
      },
    };
  }

  const markdown = fs.readFileSync(absHandoff, "utf8");
  const parsed = parseSnapshotBlock(markdown);
  if (!parsed.ok) {
    return {
      exitCode: 2,
      report: {
        status: "INVALID",
        freeze_scope: "all",
        reason: parsed.error,
        repos: [],
        files: [],
        undeclared_dirty_avoid: [],
      },
    };
  }

  const repoResults = [];
  const liveRepos = new Map();
  let hasDrift = false;
  for (const expected of parsed.repos) {
    const live = gitBatchInfo(expected.repo);
    if (!live.ok) {
      hasDrift = true;
      repoResults.push({
        repo: expected.repo,
        status: "DRIFT",
        freeze_scope: "repo",
        reason: live.error,
      });
      continue;
    }
    liveRepos.set(normForCompare(expected.repo), live.info);
    const branchChanged = live.info.branch !== expected.branch;
    const headChanged = !live.info.head.toLowerCase().startsWith(expected.head.toLowerCase()) &&
      live.info.head.toLowerCase() !== expected.head.toLowerCase();
    if (branchChanged || headChanged) {
      hasDrift = true;
      repoResults.push({
        repo: expected.repo,
        status: "DRIFT",
        freeze_scope: "repo",
        branch: live.info.branch,
        head: live.info.head,
        expected_branch: expected.branch,
        expected_head: expected.head,
        reason: branchChanged
          ? `branch changed: expected '${expected.branch}', got '${live.info.branch}'`
          : `HEAD changed: expected '${expected.head}', got '${live.info.head}'`,
      });
    } else {
      repoResults.push({
        repo: expected.repo,
        status: "OK",
        freeze_scope: "none",
        branch: live.info.branch,
        head: live.info.head,
      });
    }
  }

  const declaredRelByRepo = new Map();
  for (const key of liveRepos.keys()) {
    declaredRelByRepo.set(key, new Set());
  }

  const fileResults = [];
  for (const expected of parsed.writable) {
    const absFile = path.resolve(expected.path);
    const repoKey = EXTERNAL_REPO_TAGS.has(expected.repo) ? null : normForCompare(expected.repo);

    if (repoKey !== null && liveRepos.has(repoKey)) {
      const repoInfo = liveRepos.get(repoKey);
      const escapeCheck = resolveRealInside(absFile, repoInfo.repo);
      if (!escapeCheck.ok) {
        hasDrift = true;
        fileResults.push({
          path: absFile,
          repo: expected.repo,
          status: "DRIFT",
          writable_allowed: false,
          freeze_scope: "file",
          reason: escapeCheck.reason,
        });
        continue;
      }
      const relPosix = toPosixRelative(repoInfo.repo, absFile);
      declaredRelByRepo.get(repoKey).add(isWin() ? relPosix.toLowerCase() : relPosix);
    }

    const state = probeFileState(absFile);
    if (state.kind === "error") {
      hasDrift = true;
      fileResults.push({
        path: absFile,
        repo: expected.repo,
        status: "DRIFT",
        writable_allowed: false,
        freeze_scope: "file",
        reason: state.value,
      });
      continue;
    }

    const actual = state.value === NON_EXISTENT ? NON_EXISTENT : state.value.toLowerCase();
    if (actual !== expected.sha256) {
      hasDrift = true;
      fileResults.push({
        path: absFile,
        repo: expected.repo,
        status: "DRIFT",
        writable_allowed: false,
        freeze_scope: "file",
        expected: expected.sha256,
        actual,
        reason:
          expected.sha256 === NON_EXISTENT
            ? "file declared non-existent now exists on disk"
            : actual === NON_EXISTENT
              ? "file no longer exists on disk"
              : "SHA-256 mismatch",
      });
    } else {
      fileResults.push({
        path: absFile,
        repo: expected.repo,
        status: "OK",
        writable_allowed: true,
        freeze_scope: "none",
      });
    }
  }

  const undeclaredDirtyAvoid = [];
  for (const [key, info] of liveRepos.entries()) {
    const declared = declaredRelByRepo.get(key) || new Set();
    for (const [rel, code] of Object.entries(info.dirty)) {
      const cmp = isWin() ? rel.toLowerCase() : rel;
      if (!declared.has(cmp)) {
        undeclaredDirtyAvoid.push({ repo: info.repo, path: rel, git: code });
      }
    }
  }

  return {
    exitCode: hasDrift ? 1 : 0,
    report: {
      status: hasDrift ? "DRIFT" : "OK",
      freeze_scope: hasDrift ? "partial" : "none",
      repos: repoResults,
      files: fileResults,
      undeclared_dirty_avoid: undeclaredDirtyAvoid,
    },
  };
}

export function allocateHandoffPath(handoffsDir, topic) {
  const dir = path.resolve(handoffsDir);
  fs.mkdirSync(dir, { recursive: true });
  const slug =
    String(topic || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "handoff";
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const candidate = path.join(dir, `${stamp}-${slug}.md`);
  if (!fs.existsSync(candidate)) return candidate;
  for (let i = 0; i < 16; i += 1) {
    const suffix = crypto.randomBytes(2).toString("hex");
    const alt = path.join(dir, `${stamp}-${slug}-${suffix}.md`);
    if (!fs.existsSync(alt)) return alt;
  }
  throw new Error(`Could not allocate unique handoff path in ${dir}`);
}

function parseFlags(argv) {
  const repos = [];
  const writable = [];
  let dir = null;
  let topic = null;
  let json = false;
  const positional = [];

  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === "--repo" && i + 1 < argv.length) {
      repos.push(argv[++i]);
    } else if (tok === "--writable" && i + 1 < argv.length) {
      writable.push(argv[++i]);
    } else if (tok === "--dir" && i + 1 < argv.length) {
      dir = argv[++i];
    } else if (tok === "--topic" && i + 1 < argv.length) {
      topic = argv[++i];
    } else if (tok === "--json") {
      json = true;
    } else if (tok.startsWith("--")) {
      return { error: `Unknown or incomplete flag: ${tok}` };
    } else {
      positional.push(tok);
    }
  }
  return { repos, writable, dir, topic, json, positional };
}

function printVerifyText(report) {
  console.log(`HANDOFF_VERIFY: ${report.status} (repos=${report.repos.length}, files=${report.files.length})`);
  if (report.reason) console.log(`  REASON: ${report.reason}`);
  for (const r of report.repos) {
    if (r.status === "OK") {
      console.log(`  [REPO OK] ${r.repo} (${r.branch} @ ${r.head.slice(0, 9)})`);
    } else {
      console.log(`  [REPO DRIFT] ${r.repo} — freeze=${r.freeze_scope} (${r.reason})`);
    }
  }
  for (const f of report.files) {
    if (f.status === "OK") {
      console.log(`  [FILE OK] ${f.path} (writable_allowed=true)`);
    } else {
      console.log(`  [FILE DRIFT] ${f.path} (writable_allowed=false, freeze=${f.freeze_scope}; ${f.reason})`);
    }
  }
  if (report.undeclared_dirty_avoid.length > 0) {
    console.log("  [AVOID UNDECLARED DIRTY]:");
    for (const item of report.undeclared_dirty_avoid) {
      console.log(`    - ${item.path} (${item.git}) [repo: ${item.repo}]`);
    }
  }
}

function main(argv) {
  const [command, ...rest] = argv;
  if (!command || command === "-h" || command === "--help") {
    console.error(
      "Usage:\n" +
        "  handoff-snapshot.mjs snapshot --repo <dir> [--writable <file> ...] [--json]\n" +
        "  handoff-snapshot.mjs verify <handoff-file> [--json]\n" +
        "  handoff-snapshot.mjs allocate-path --dir <dir> --topic <slug>"
    );
    return 2;
  }

  const opts = parseFlags(rest);
  if (opts.error) {
    console.error(`INVALID: ${opts.error}`);
    return 2;
  }

  if (command === "snapshot") {
    const res = createSnapshot({ repos: opts.repos, writable: opts.writable });
    if (!res.ok) {
      console.error(`INVALID: ${res.error}`);
      return 2;
    }
    if (opts.json) {
      console.log(JSON.stringify(res.snapshot, null, 2));
    } else {
      console.log(formatSnapshotMarkdown(res.snapshot));
    }
    return 0;
  }

  if (command === "verify") {
    const file = opts.positional[0];
    if (!file) {
      console.error("INVALID: missing <handoff-file> argument");
      return 2;
    }
    const res = verifyHandoffFile(file);
    if (opts.json) {
      console.log(JSON.stringify(res.report, null, 2));
    } else {
      printVerifyText(res.report);
    }
    return res.exitCode;
  }

  if (command === "allocate-path") {
    if (!opts.dir || !opts.topic) {
      console.error("INVALID: allocate-path requires --dir <dir> and --topic <slug>");
      return 2;
    }
    try {
      console.log(allocateHandoffPath(opts.dir, opts.topic));
      return 0;
    } catch (err) {
      console.error(`ERROR: ${err.message}`);
      return 2;
    }
  }

  console.error(`INVALID: unknown command '${command}'`);
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
