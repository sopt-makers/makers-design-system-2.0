#!/usr/bin/env node
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { runCommand } from "./run.ts";
import { collectRules, loadRule } from "./transforms/collect.ts";

const TRANSFORMS = resolve(import.meta.dirname, "transforms");

const COMMANDS: Record<string, string> = {
  token: "v1 색, 글자, 아이콘을 판정해 v2로 바꾸고 결과를 요약해요",
  component: "v1 컴포넌트를 판정해 v2로 바꾸고 결과를 요약해요",
};

const HELP = `사용법: mds-migrate <명령> <경로> [--dry] [--report <파일>]
       mds-migrate --list

명령
${Object.entries(COMMANDS)
  .map(([name, description]) => `  ${name.padEnd(8)}${description}`)
  .join("\n")}

옵션
  --dry            소스 파일을 쓰지 않아요. --report 파일은 써요
  --report <파일>  리포트 JSON을 저장해요(대상 레포 밖 경로를 권해요)
  --list           규칙 목록을 출력해요
  -h, --help       도움말을 출력해요

종료 코드: 0 정상(undecided, manual이 있어도 0), 1 규칙 오류·개수 불일치, 2 경로나 규칙 확인 실패`;

const main = (args: string[]): number => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      dry: { type: "boolean" },
      report: { type: "string" },
      list: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });

  if (values.help) {
    console.log(HELP);
    return 0;
  }

  if (values.list) {
    const rules = collectRules(TRANSFORMS).map(loadRule);
    console.log(
      rules.length === 0
        ? "등록된 규칙이 없어요."
        : rules
            .map(
              ({ name, command, description }) =>
                `${name}  [${command}] ${description}`,
            )
            .join("\n"),
    );
    return 0;
  }

  const [command, target] = positionals;
  if (!command) {
    console.error(HELP);
    return 1;
  }
  if (!Object.hasOwn(COMMANDS, command)) {
    console.error(`알 수 없는 명령이에요: ${command}`);
    return 1;
  }
  if (!target) {
    console.error(`경로를 지정해 주세요: mds-migrate ${command} <경로>`);
    return 1;
  }
  return runCommand(command, target, {
    dry: values.dry ?? false,
    report: values.report,
    transforms: TRANSFORMS,
  });
};

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
