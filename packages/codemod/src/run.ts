// mds-migrate token: 규칙마다 jscodeshift CLI를 자식 프로세스로 실행하고(ADR 001),
// 규칙이 MDS_LOG에 남긴 파일별 결과를 모아 터미널 요약, 리포트 JSON, 종료 코드를 정한다.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import pkg from "../package.json" with { type: "json" };
import type { FileRecord } from "./core/report.ts";
import { STATUS_LABEL, STATUSES, type Status } from "./core/site.ts";
import {
  collectRules,
  type LoadedRule,
  loadRule,
} from "./transforms/collect.ts";

const require = createRequire(import.meta.url);

/** jscodeshift 기본 옵션. 파서는 실행당 하나만 고를 수 있어 tsx로 고정하고, 파싱에 실패한 파일은 exit 1로 드러난다 */
export const JSCODESHIFT_ARGS = [
  "--no-babel",
  "--fail-on-error",
  "--parser=tsx",
  "--extensions=js,jsx,ts,tsx",
  "--ignore-pattern=**/*.d.ts",
  "--ignore-pattern=**/node_modules/**",
];

type RuleRun = {
  rule: string;
  processed: number;
  logged: number;
  changed: number;
  exit: number | null;
  output: string;
  records: FileRecord[];
};

const runRule = (rule: LoadedRule, target: string, dry: boolean): RuleRun => {
  const log = join(mkdtempSync(join(tmpdir(), "mds-migrate-")), "items.jsonl");
  const child = spawnSync(
    process.execPath,
    [
      require.resolve("jscodeshift/bin/jscodeshift.js"),
      "-t",
      rule.file,
      ...JSCODESHIFT_ARGS,
      ...(dry ? ["--dry"] : []),
      target,
    ],
    {
      env: { ...process.env, MDS_LOG: log },
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    },
  );
  const output = `${child.stdout ?? ""}${child.stderr ?? ""}`;
  const records = existsSync(log)
    ? readFileSync(log, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line) as FileRecord)
    : [];
  // 처리 파일 수는 jscodeshift 출력 문구에서 읽는다. 문구가 바뀌면 개수 대조가 실패로 드러난다(ADR 001)
  const processed = Number(output.match(/Processing (\d+) files/)?.[1] ?? 0);
  return {
    rule: rule.name,
    processed,
    logged: records.length,
    changed: Number(output.match(/(\d+) ok/)?.[1] ?? 0),
    exit: child.status,
    output,
    records,
  };
};

const git = (cwd: string, ...args: string[]) => {
  const r = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : undefined;
};

/** origin의 owner/name, 없으면 폴더 이름(contracts.md 미결 항목대로) */
const repoOf = (dir: string, root: string) => {
  const url = git(dir, "remote", "get-url", "origin");
  return url?.match(/[:/]([^/:]+\/[^/]+?)(?:\.git)?$/)?.[1] ?? basename(root);
};

export const runToken = (
  targetArg: string,
  options: { dry: boolean; report?: string; transforms: string },
): number => {
  const target = resolve(targetArg);
  if (!existsSync(target)) {
    console.error(`경로가 없어요: ${targetArg}`);
    return 2;
  }
  let rules: LoadedRule[];
  try {
    rules = collectRules(options.transforms).map(loadRule);
  } catch (error) {
    console.error(
      `규칙을 불러오지 못했어요: ${error instanceof Error ? error.message : error}`,
    );
    return 2;
  }

  const dir = statSync(target).isDirectory() ? target : dirname(target);
  const root = git(dir, "rev-parse", "--show-toplevel") ?? process.cwd();
  // 규칙마다 오래 걸릴 수 있어 진행 상황을 stderr로 알린다 (터미널일 때만)
  const progress = process.stderr.isTTY;
  const runs = rules.map((rule, i) => {
    const step = `[${i + 1}/${rules.length}] ${rule.name}`;
    if (progress) process.stderr.write(`${step} 실행 중...\n`);
    const start = Date.now();
    const run = runRule(rule, target, options.dry);
    if (progress)
      process.stderr.write(
        `${step} 완료 (${((Date.now() - start) / 1000).toFixed(1)}초)\n`,
      );
    return run;
  });

  const items = runs.flatMap((r) =>
    r.records.flatMap((rec) =>
      rec.items.map(({ manual: _, ...item }) => ({
        file: relative(root, rec.file),
        rule: rec.rule,
        ...item,
      })),
    ),
  );
  const summary = Object.fromEntries(
    STATUSES.map((s) => [s, items.filter((i) => i.status === s).length]),
  ) as Record<Status, number>;

  // 터미널 요약: 옵션과 관계없이 항상
  const lines = [
    `mds-migrate token ${targetArg}${options.dry ? " (--dry: 소스를 쓰지 않음)" : ""}`,
    ...runs.map(
      (r) =>
        `  ${r.rule}: 파일 ${r.processed}개 처리, ${r.changed}개 ${options.dry ? "변경 예정" : "변경"}`,
    ),
    ...STATUSES.map(
      (s) =>
        `  ${s.padEnd(10)} ${String(summary[s]).padStart(5)}  ${STATUS_LABEL[s]}`,
    ),
  ];
  const changed = items.filter(
    (i) => i.status === "decided" && i.value === "changed",
  );
  if (changed.length)
    lines.push(`  값이 바뀌는 decided: ${changed.length}건 (화면 확인 필요)`);
  const reasons = new Map<string, number>();
  for (const i of items) {
    if (i.status === "undecided" || i.status === "manual") {
      const key = `${i.status} ${i.reason}`;
      reasons.set(key, (reasons.get(key) ?? 0) + 1);
    }
  }
  for (const [key, n] of [...reasons].sort((a, b) => b[1] - a[1])) {
    lines.push(`    ${key} ${n}`);
  }

  // 실패: 규칙 오류(exit≠0), 파일별 오류, 처리 수와 기록 수 불일치(로드 실패, 워커 급사)
  const failures = runs.flatMap((r) => [
    ...(r.exit !== 0 ? [`${r.rule}: jscodeshift가 ${r.exit}로 끝남`] : []),
    ...(r.processed !== r.logged
      ? [`${r.rule}: 처리 ${r.processed}개인데 결과는 ${r.logged}개`]
      : []),
    ...r.records
      .filter((rec) => rec.error)
      .map((rec) => `${r.rule}: ${relative(root, rec.file)} ${rec.error}`),
  ]);
  for (const r of runs) if (r.exit !== 0) console.error(r.output);
  if (failures.length) lines.push("실패", ...failures.map((f) => `  ${f}`));
  console.log(lines.join("\n"));

  if (options.report) {
    const path = resolve(options.report);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(
      path,
      `${JSON.stringify(
        {
          tool: "mds-migrate",
          version: pkg.version,
          repo: repoOf(dir, root),
          commit: git(dir, "rev-parse", "HEAD") ?? null,
          generatedAt: new Date().toISOString(),
          dry: options.dry,
          summary,
          items,
        },
        null,
        2,
      )}\n`,
    );
    console.log(`리포트: ${path}`);
  }
  return failures.length ? 1 : 0;
};
