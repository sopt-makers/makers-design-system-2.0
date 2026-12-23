// 규칙은 transforms/<이름>/index.{ts,js} 폴더 하나다. 빌드 엔트리, --list, 명령 실행이 모두 이 함수의 결과를 쓴다.
// src에서는 index.ts, dist에서는 index.js를 찾는다(빌드가 같은 폴더 구조로 내보낸다).
import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

export type RuleFile = { name: string; file: string };

export const collectRules = (dir: string): RuleFile[] =>
  // 규칙이 하나도 없으면 빌드가 dist/transforms를 만들지 않는다
  (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : [])
    .filter((d) => d.isDirectory())
    .flatMap((d) => {
      const file = ["index.ts", "index.js"]
        .map((f) => join(dir, d.name, f))
        .find((f) => existsSync(f));
      return file ? [{ name: d.name, file }] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name));

/** command: 규칙이 속한 명령(token, component). 없으면 token */
export type LoadedRule = RuleFile & { description: string; command: string };

/**
 * jscodeshift는 규칙 로드 실패도 exit 0으로 끝내므로(ADR 001) 실행 전에 require로 확인한다.
 * import가 아니라 require인 이유: top-level await 규칙은 require에서만 실패로 드러난다.
 */
export const loadRule = (rule: RuleFile): LoadedRule => {
  const mod = createRequire(import.meta.url)(rule.file);
  if (typeof mod.default !== "function") {
    throw new Error(`규칙 ${rule.name}에 default 함수가 없어요: ${rule.file}`);
  }
  return {
    ...rule,
    description: typeof mod.description === "string" ? mod.description : "",
    command: typeof mod.command === "string" ? mod.command : "token",
  };
};
