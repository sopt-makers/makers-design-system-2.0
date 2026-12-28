import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const CLI = resolve(import.meta.dirname, "../src/cli.ts");
const run = (...args: string[]) =>
  spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });

const FIXTURE = (rule: string, name: string) =>
  resolve(
    import.meta.dirname,
    `../src/transforms/${rule}/__testfixtures__/${name}`,
  );

/** emotion 템플릿 1개, stitches 1개, 제외돼야 하는 .d.ts와 node_modules 파일 */
const makeTarget = () => {
  const dir = mkdtempSync(join(tmpdir(), "mds-cli-"));
  mkdirSync(join(dir, "src/node_modules/x"), { recursive: true });
  copyFileSync(
    FIXTURE("color-import", "emotion-template.input.tsx"),
    join(dir, "src/a.tsx"),
  );
  copyFileSync(
    FIXTURE("color-stitches-token", "basic.input.tsx"),
    join(dir, "src/b.tsx"),
  );
  copyFileSync(join(dir, "src/b.tsx"), join(dir, "src/types.d.ts"));
  copyFileSync(join(dir, "src/b.tsx"), join(dir, "src/node_modules/x/c.tsx"));
  return dir;
};

describe("mds-migrate", () => {
  it("--help는 사용법을 출력하고 0으로 끝난다", () => {
    const { status, stdout } = run("--help");
    expect(status).toBe(0);
    expect(stdout).toContain("mds-migrate <명령> <경로>");
  });

  it("--list는 src/transforms의 규칙 폴더를 모두 출력하고 0으로 끝난다", () => {
    const { status, stdout } = run("--list");
    expect(status).toBe(0);
    expect(stdout).toContain("color-import  ");
    expect(stdout).toContain("color-stitches-token  ");
  });

  it.each([
    [[]],
    [["nope"]],
    [["token"]],
    [["scan", "src"]],
    [["--print"]],
  ])("%j는 1로 끝난다", (args) => {
    const { status, stderr } = run(...args);
    expect(status).toBe(1);
    expect(stderr).not.toBe("");
  });

  it("없는 경로는 2로 끝난다", () => {
    expect(run("token", join(tmpdir(), "mds-no-such-dir")).status).toBe(2);
  });
});

describe("mds-migrate token", () => {
  it("--dry --report는 소스를 쓰지 않고 리포트를 쓴다", () => {
    const dir = makeTarget();
    const before = readFileSync(join(dir, "src/a.tsx"), "utf8");
    const report = join(dir, "out/report.json");
    const { status, stdout } = run(
      "token",
      join(dir, "src"),
      "--dry",
      "--report",
      report,
    );

    expect(status).toBe(0);
    expect(stdout).toContain("디자이너 결정 필요");
    expect(readFileSync(join(dir, "src/a.tsx"), "utf8")).toBe(before);
    const json = JSON.parse(readFileSync(report, "utf8"));
    expect(Object.keys(json)).toEqual(
      expect.arrayContaining([
        "tool",
        "version",
        "repo",
        "commit",
        "generatedAt",
        "summary",
        "items",
      ]),
    );
    expect(json.summary).toEqual({
      auto: 9,
      decided: 3,
      undecided: 2,
      manual: 2,
    });
    // .d.ts와 node_modules는 처리하지 않는다
    const files = [...new Set(json.items.map((i: { file: string }) => i.file))];
    expect(
      files.map((f) => String(f).split("/").slice(-2).join("/")).sort(),
    ).toEqual(["src/a.tsx", "src/b.tsx"]);
    for (const i of json.items) {
      if (i.status === "decided")
        expect(["same", "changed"]).toContain(i.value);
    }
  });

  it("--report가 없으면 리포트 파일을 만들지 않고, 적용 결과가 fixture output과 같다", () => {
    const dir = makeTarget();
    const { status, stdout } = run("token", join(dir, "src"));
    expect(status).toBe(0);
    expect(stdout).not.toContain("리포트:");
    expect(readFileSync(join(dir, "src/a.tsx"), "utf8")).toBe(
      readFileSync(
        FIXTURE("color-import", "emotion-template.output.tsx"),
        "utf8",
      ),
    );
    expect(readFileSync(join(dir, "src/b.tsx"), "utf8")).toBe(
      readFileSync(FIXTURE("color-stitches-token", "basic.output.tsx"), "utf8"),
    );
  });

  it("파싱하지 못하는 파일이 있으면 1로 끝나고 실패를 보여 준다", () => {
    const dir = makeTarget();
    writeFileSync(join(dir, "src/broken.tsx"), "const = ;");
    const { status, stdout } = run("token", join(dir, "src"), "--dry");
    expect(status).toBe(1);
    expect(stdout).toContain("실패");
  });
});

/** component fixture 3개: 바뀌는 것, 바뀌면 안 되는 것(v1 유지 Skeleton 포함), manual */
const makeComponentTarget = () => {
  const dir = mkdtempSync(join(tmpdir(), "mds-cli-component-"));
  mkdirSync(join(dir, "src"));
  for (const name of ["decided", "keep", "manual"])
    copyFileSync(
      FIXTURE("component-jsx", `${name}.input.tsx`),
      join(dir, `src/${name}.tsx`),
    );
  return dir;
};

describe("mds-migrate component", () => {
  it("--dry --report는 소스를 쓰지 않고, component 규칙만 실행한다", () => {
    const dir = makeComponentTarget();
    const before = readFileSync(join(dir, "src/decided.tsx"), "utf8");
    const report = join(dir, "out/report.json");
    const { status, stdout } = run(
      "component",
      join(dir, "src"),
      "--dry",
      "--report",
      report,
    );
    expect(status).toBe(0);
    expect(stdout).toContain("mds-migrate component");
    expect(stdout).toContain("component-jsx  검사한 파일 3개");
    expect(stdout).not.toContain("color-import");
    expect(stdout).toContain("v1 유지 1곳(Skeleton 등)");
    expect(stdout).toContain("@sopt-mds/ui/index.css");
    expect(readFileSync(join(dir, "src/decided.tsx"), "utf8")).toBe(before);
    expect(JSON.parse(readFileSync(report, "utf8")).summary).toEqual({
      auto: 0,
      decided: 4,
      undecided: 0,
      manual: 6,
    });
  });

  it("적용 결과가 fixture output과 같다", () => {
    const dir = makeComponentTarget();
    expect(run("component", join(dir, "src")).status).toBe(0);
    for (const name of ["decided", "keep", "manual"])
      expect(readFileSync(join(dir, `src/${name}.tsx`), "utf8")).toBe(
        readFileSync(FIXTURE("component-jsx", `${name}.output.tsx`), "utf8"),
      );
  });
});

// 제품에서는 빌드 산출물(dist/cli.js)을 쓴다. 산출물이 있을 때만 src 실행과 결과가 같은지 본다.
// 실패하면 dist가 src보다 오래된 것일 수 있으니 pnpm --filter @sopt-mds/codemod build 뒤 다시 돌린다
const DIST = resolve(import.meta.dirname, "../dist/cli.js");

describe.skipIf(!existsSync(DIST))("dist/cli.js 스모크", () => {
  const runWith = (cli: string, ...args: string[]) =>
    spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
  const strip = (json: Record<string, unknown>) => {
    const { generatedAt: _, ...rest } = json;
    return rest;
  };

  it("--list, --dry --report, 실제 적용 결과가 src 실행과 같다", () => {
    expect(runWith(DIST, "--list").stdout).toBe(runWith(CLI, "--list").stdout);

    const [a, b] = [makeTarget(), makeTarget()];
    const dryA = runWith(
      DIST,
      "token",
      join(a, "src"),
      "--dry",
      "--report",
      join(a, "r.json"),
    );
    const dryB = runWith(
      CLI,
      "token",
      join(b, "src"),
      "--dry",
      "--report",
      join(b, "r.json"),
    );
    expect(dryA.status).toBe(0);
    expect(dryB.status).toBe(0);
    const report = (dir: string) =>
      strip(JSON.parse(readFileSync(join(dir, "r.json"), "utf8")));
    // 워커가 파일 결과를 쓰는 순서는 매번 다르므로 파일, 줄 순으로 맞춘다
    const items = (dir: string) =>
      (report(dir).items as { file: string; line: number }[])
        .map((i) => ({ ...i, file: i.file.split("/src/").at(-1) ?? "" }))
        .sort((x, y) => x.file.localeCompare(y.file) || x.line - y.line);
    expect(items(a)).toEqual(items(b));
    expect(report(a).summary).toEqual(report(b).summary);

    const component = (cli: string) => {
      const dir = makeComponentTarget();
      runWith(
        cli,
        "component",
        join(dir, "src"),
        "--dry",
        "--report",
        join(dir, "r.json"),
      );
      return items(dir);
    };
    expect(component(DIST)).toEqual(component(CLI));

    expect(runWith(DIST, "token", join(a, "src")).status).toBe(0);
    expect(runWith(CLI, "token", join(b, "src")).status).toBe(0);
    for (const f of [
      "src/a.tsx",
      "src/b.tsx",
      "src/types.d.ts",
      "src/node_modules/x/c.tsx",
    ]) {
      expect(readFileSync(join(a, f), "utf8")).toBe(
        readFileSync(join(b, f), "utf8"),
      );
    }
  }, 10_000);
});
