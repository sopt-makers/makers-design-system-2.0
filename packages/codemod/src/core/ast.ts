// 어댑터들이 같이 쓰는 AST 도우미
import type { ASTPath, JSCodeshift, MemberExpression } from "jscodeshift";
import { stateOf } from "./css.ts";
import { record } from "./report.ts";
import type { Item, State } from "./site.ts";

const byLine = (a: Item, b: Item) => a.line - b.line;

type AnyNode = { type: string; [key: string]: unknown };

/** 객체 키 이름. 계산된 키(동적)면 undefined */
export const keyName = (prop: AnyNode): string | undefined => {
  if (prop.computed) return undefined;
  const key = prop.key as AnyNode;
  if (key.type === "Identifier") return key.name as string;
  if (key.type === "StringLiteral" || key.type === "Literal") {
    return typeof key.value === "string" ? key.value : undefined;
  }
  return undefined;
};

export const isProperty = (node: AnyNode): boolean =>
  node.type === "ObjectProperty" || node.type === "Property";

/**
 * 값이 들어 있는 속성보다 바깥에 있는 객체 키들('&:hover', variants 이름 등)로 상태를 정한다.
 * 상태가 둘 이상이면 mixed-state, 바깥 키가 계산된 키면 셀렉터를 알 수 없어 dynamic
 */
export const objectState = (
  path: ASTPath,
): State | "mixed-state" | "dynamic" => {
  const keys: string[] = [];
  let p: ASTPath | null = path.parent;
  let first = true;
  while (p) {
    const node = p.node as unknown as AnyNode;
    if (isProperty(node)) {
      // 첫 속성은 값이 직접 들어 있는 속성(color 등)이라 셀렉터가 아니다
      if (!first) {
        const key = keyName(node);
        if (key === undefined) return "dynamic";
        keys.push(key);
      }
      first = false;
    }
    p = p.parent;
  }
  return stateOf(keys) ?? "mixed-state";
};

/** `local.fg.neutral.bold` 같은 멤버 식 */
export const memberOf = (
  j: JSCodeshift,
  local: string,
  token: string,
): MemberExpression =>
  token
    .split(".")
    .reduce<MemberExpression | ReturnType<JSCodeshift["identifier"]>>(
      (obj, key) => j.memberExpression(obj, j.identifier(key)),
      j.identifier(local),
    ) as MemberExpression;

/** 규칙 본문을 감싸 파일마다 결과를 한 줄 남긴다. 오류도 남기고 다시 던진다(jscodeshift가 오류로 센다) */
export const withRecord = (
  rule: string,
  file: string,
  run: () => { items: Item[]; source: string; kept?: string[] },
): string => {
  try {
    const { items, source, kept } = run();
    record({
      file,
      rule,
      items: items.sort(byLine),
      ...(kept?.length ? { kept } : {}),
    });
    return source;
  } catch (error) {
    record({
      file,
      rule,
      items: [],
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
};
