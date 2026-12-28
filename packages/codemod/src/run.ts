// mds-migrate <명령>: 그 명령의 규칙마다 jscodeshift CLI를 자식 프로세스로 실행하고(ADR 001),
// 규칙이 MDS_LOG에 남긴 파일별 결과를 모아 터미널 요약, 리포트 JSON, 종료 코드를 정한다.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import pkg from "../package.json" with { type: "json" };
import type { FileRecord } from "./core/report.ts";
import {
  CHECK_LABEL,
  REASON_LABEL,
  STATUSES,
  type Status,
} from "./core/site.ts";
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

/** 터미널에 파일:줄로 보여 주는 undecided, manual 최대 개수 */
const SHOWN = 5;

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
  const dir = mkdtempSync(join(tmpdir(), "mds-migrate-"));
  try {
    return runRuleIn(rule, target, dry, join(dir, "items.jsonl"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const runRuleIn = (
  rule: LoadedRule,
  target: string,
  dry: boolean,
  log: string,
): RuleRun => {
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

/** 명령마다 다른 터미널 문구 */
type Text = { changed: string; footer: string; next?: string };
const TEXT: Record<"token" | "component", Text> = {
  token: {
    changed: "화면의 색이나 글자가 바뀌어요",
    footer: "var(--colors-*)와 hex 값은 이 도구가 보지 않아요",
    next: "@sopt-mds/design-tokens와 @sopt-mds/icons를 설치해요",
  },
  component: {
    changed: "화면이 바뀌어요",
    footer: "훅, Provider, 하위 컴포넌트(Dialog.Title 등)는 직접 옮겨요",
    next: "@sopt-mds/ui를 설치하고 앱 진입점에서 @sopt-mds/ui/index.css를 import해요",
  },
};

export const runCommand = (
  command: string,
  targetArg: string,
  options: { dry: boolean; report?: string; transforms: string },
): number => {
  const text =
    (TEXT as Record<string, Text | undefined>)[command] ?? TEXT.token;
  const target = resolve(targetArg);
  if (!existsSync(target)) {
    console.error(`경로가 없어요: ${targetArg}`);
    return 2;
  }
  let rules: LoadedRule[];
  try {
    rules = collectRules(options.transforms)
      .map(loadRule)
      .filter((r) => r.command === command);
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

  // 터미널 요약: 옵션과 관계없이 항상. 색은 터미널이고 NO_COLOR가 없을 때만
  const color = process.stdout.isTTY && !process.env.NO_COLOR;
  const paint = (code: number, text: string) =>
    color ? `\x1b[${code}m${text}\x1b[0m` : text;
  const green = (t: string) => paint(32, t);
  const yellow = (t: string) => paint(33, t);
  const red = (t: string) => paint(31, t);
  const dim = (t: string) => paint(2, t);

  const total = items.length;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const done = summary.auto + summary.decided;
  const row = (icon: string, label: string, n: number) =>
    `  ${icon} ${label}  ${String(n).padStart(4)}건  ${String(pct(n)).padStart(3)}%`;
  const changed = items.filter(
    (i) => i.status === "decided" && i.value === "changed",
  );
  const lines = [
    `mds-migrate ${command} ${targetArg}${options.dry ? dim("  (--dry: 파일은 바뀌지 않음)") : ""}`,
    "",
    "규칙별 파일 처리",
    ...runs.map(
      (r) =>
        `  ${r.rule}  검사한 파일 ${r.processed}개 · ${options.dry ? "변경 예정 파일" : "변경한 파일"} ${r.changed}개`,
    ),
    "",
    green(row("✔", "자동으로 변환된 항목", done)),
    yellow(row("?", "디자이너가 결정할 항목", summary.undecided)),
    red(row("⚠", "직접 확인할 항목", summary.manual)),
    dim("  ──────────────────────"),
    `    합계  ${String(total).padStart(4)}건`,
  ];

  if (done) {
    lines.push("", green("✔ 변환됨"));
    lines.push(
      `    자동 ${summary.auto}건 · 디자이너 결정대로 ${summary.decided}건`,
    );
    if (changed.length)
      lines.push(
        `    ⚠ 이 중 ${changed.length}건은 ${text.changed}. 눈으로 확인하세요`,
      );
    for (const [check, { text }] of Object.entries(CHECK_LABEL)) {
      const n = items.filter((i) => i.check === check).length;
      if (n) lines.push(`    ⚠ 이 중 ${n}건은 ${text}`);
    }
  }

  // 사람이 처리할 사유: status별로 묶고 건수 많은 순, 위 3개만
  const sections = [
    ["undecided", "?", "디자이너 결정 필요", yellow],
    ["manual", "⚠", "직접 고쳐야 함", red],
  ] as const;
  for (const [status, icon, title, tint] of sections) {
    const count = new Map<string, number>();
    for (const i of items) {
      if (i.status === status)
        count.set(i.reason, (count.get(i.reason) ?? 0) + 1);
    }
    if (count.size === 0) continue;
    const sorted = [...count].sort((a, b) => b[1] - a[1]);
    lines.push("", tint(`${icon} ${title} (${summary[status]}건)`));
    for (const [reason, n] of sorted.slice(0, 3)) {
      lines.push(
        `  ${String(n).padStart(4)}건  ${REASON_LABEL[reason as keyof typeof REASON_LABEL]}`,
      );
    }
    const rest = sorted.slice(3).reduce((sum, [, n]) => sum + n, 0);
    if (rest) lines.push(`  ${String(rest).padStart(4)}건  그 외`);
  }

  // stitches.config의 `...colors`는 마지막에 손으로 지우는 줄이라 목록에서 뺀다
  const todo = items
    .filter(
      (i) =>
        (i.status === "undecided" ||
          i.status === "manual" ||
          i.check !== undefined) &&
        !(i.v1 === "colors" && /(^|\/)stitches\.config\.[jt]sx?$/.test(i.file)),
    )
    .sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  if (todo.length) {
    lines.push(
      "",
      `확인할 곳 (${todo.length}건 중 ${Math.min(SHOWN, todo.length)}건)`,
    );
    for (const i of todo.slice(0, SHOWN)) {
      const tag =
        i.status === "undecided"
          ? "결정 필요"
          : i.status === "manual"
            ? "직접 수정"
            : i.check && CHECK_LABEL[i.check].tag;
      lines.push(`    ${i.file}:${i.line}  ${i.v1}  ${dim(tag ?? "")}`);
    }
  }

  const kept = runs.flatMap((r) => r.records.flatMap((rec) => rec.kept ?? []));
  if (kept.length) {
    const names = [...new Set(kept)].sort().slice(0, 3).join(", ");
    lines.push(
      "",
      dim(
        `v1 유지 ${kept.length}곳(${names} 등)은 v2에 대응이 없어 바꾸지 않아요`,
      ),
    );
  }

  const next = [
    ...(text.next ? [text.next] : []),
    ...(options.report
      ? []
      : [
          `--report 파일.json 으로 ${summary.undecided + summary.manual}건 전체 목록 저장`,
        ]),
    ...(options.dry ? [`--dry 빼고 실행하면 변환 ${done}건이 적용돼요`] : []),
  ];
  if (next.length)
    lines.push("", "다음 단계", ...next.map((n, k) => `    ${k + 1}. ${n}`));
  lines.push("", dim(text.footer));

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
