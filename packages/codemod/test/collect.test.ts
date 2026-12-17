import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../vite.config.ts";
import { collectRules, loadRule } from "../src/transforms/collect.ts";

const makeRules = (files: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), "mds-rules-"));
  writeFileSync(join(dir, "package.json"), '{"type":"module"}');
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
};

const firstRule = (dir: string) => {
  const [rule] = collectRules(dir);
  if (!rule) throw new Error("규칙이 없음");
  return rule;
};

describe("collectRules", () => {
  it("index 파일이 있는 폴더만 이름순으로 모은다", () => {
    const dir = makeRules({
      "b-rule/index.js": "",
      "a-rule/index.ts": "",
      "no-index/other.js": "",
    });
    expect(collectRules(dir).map((r) => r.name)).toEqual(["a-rule", "b-rule"]);
  });

  it("폴더가 없으면 빈 목록이다", () => {
    expect(collectRules(join(tmpdir(), "mds-no-such-dir"))).toEqual([]);
  });

  it("빌드 엔트리가 src/transforms의 규칙과 같다", () => {
    const entry = config.build?.lib ? config.build.lib.entry : undefined;
    const names = collectRules(
      resolve(import.meta.dirname, "../src/transforms"),
    ).map((r) => `transforms/${r.name}/index`);
    expect(Object.keys(entry as object).sort()).toEqual(
      ["cli", ...names].sort(),
    );
  });
});

describe("loadRule", () => {
  it("description을 읽는다", () => {
    const dir = makeRules({
      "ok/index.js":
        'export const description = "설명"; export default () => "";',
    });
    expect(loadRule(firstRule(dir)).description).toBe("설명");
  });

  it.each([
    ["default 없음", "export const x = 1;"],
    ["로드 중 throw", 'throw new Error("boom");'],
    ["top-level await", "await Promise.resolve(); export default () => '';"],
  ])("%s는 던진다", (_, text) => {
    const dir = makeRules({ "bad/index.js": text });
    expect(() => loadRule(firstRule(dir))).toThrow();
  });
});
