import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateSkillsCollection, extractRelativeLinks } from "../support/skills.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const names = ["build", "debug", "design", "handoff", "plan", "review", "ship", "start"].map(n => "dw-" + n);
const read = p => fs.readFileSync(p, "utf8");
const files = p => fs.readdirSync(p, {recursive:true}).sort();

for (const [locale, dir] of [["en", "skills"], ["zh-CN", "locales/zh-CN/skills"]]) {
  test(locale + " works from just the eight copied directories", t => {
    const dest = fs.mkdtempSync(path.join(os.tmpdir(), "dw-portable-"));
    t.after(() => fs.rmSync(dest, {recursive:true, force:true}));
    assert.deepEqual(fs.readdirSync(path.join(root, dir)).sort(), names);
    for (const name of names) {
      const src = path.join(root, dir, name);
      const copy = path.join(dest, name);
      fs.cpSync(src, copy, {recursive:true});
      assert.deepEqual(files(copy), files(path.join(root, "skills", name)));
      const skill = read(path.join(copy, "SKILL.md"));
      assert.match(skill, /^license: MIT$/m);
      for (const rel of files(copy)) {
        const file = path.join(copy, rel);
        assert.ok(!fs.lstatSync(file).isSymbolicLink(), file);
        if (rel.startsWith("assets" + path.sep) && fs.statSync(file).isFile()) {
          assert.ok(skill.includes("./" + rel.split(path.sep).join("/")), rel);
        }
        if (!rel.endsWith(".md")) continue;
        for (const link of extractRelativeLinks(read(file))) {
          const target = path.resolve(path.dirname(file), link.split("#")[0]);
          assert.ok(target.startsWith(copy + path.sep) && fs.existsSync(target), file + " -> " + link);
        }
      }
    }
    const result = validateSkillsCollection(dest, {locale, expectedSkills:names});
    assert.deepEqual(result.errors, []);
    assert.ok(fs.existsSync(path.join(dest, "dw-review/assets/review.md")));
    assert.ok(fs.existsSync(path.join(dest, "dw-plan/assets/spec.md")));
    assert.equal(JSON.parse(read(path.join(dest, "dw-handoff/assets/run-state.json"))).schema_version, 1);
  });
}

test("bilingual entry points, local links and versions agree", () => {
  for (const file of ["README.md", "README.en.md", "INSTALL.md", "INSTALL.en.md"]) {
    const doc = read(path.join(root, file));
    for (const link of extractRelativeLinks(doc)) {
      assert.ok(fs.existsSync(path.join(root, link.split("#")[0])), link);
    }
    if (file.startsWith("README")) {
      for (const name of names) assert.ok(doc.includes(name), name);
      assert.ok(doc.includes(file === "README.md" ? "./README.en.md" : "./README.md"));
    }
  }
  const version = read(path.join(root, "VERSION")).trim();
  for (const file of ["package.json", "package-lock.json"]) {
    assert.equal(JSON.parse(read(path.join(root, file))).version, version);
  }
});

test("bilingual companion global instructions and dw-debug downstream handoff stay aligned", () => {
  for (const file of ["instructions/AGENTS.md", "locales/zh-CN/instructions/AGENTS.md"]) {
    const abs = path.join(root, file);
    assert.ok(fs.existsSync(abs), file);
    const doc = read(abs);
    assert.ok(doc.trim().length > 0, file);
    for (const link of extractRelativeLinks(doc)) {
      assert.ok(fs.existsSync(path.resolve(path.dirname(abs), link.split("#")[0])), `${file} -> ${link}`);
    }
    for (const ref of ["dw-start", "dw-debug", "dw-build", "dw-review", "dw-ship", "dw-handoff", "handoff-snapshot.mjs"]) {
      assert.ok(doc.includes(ref), `${file} missing ${ref}`);
    }
  }
  for (const file of ["skills/dw-debug/SKILL.md", "locales/zh-CN/skills/dw-debug/SKILL.md"]) {
    const doc = read(path.join(root, file));
    assert.ok(doc.includes("dw-build"), `${file} missing dw-build handoff`);
    assert.ok(doc.includes("dw-review"), `${file} missing dw-review handoff`);
  }
});
