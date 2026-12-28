// 어댑터들이 같이 쓰는 AST 도우미
import type {
  ASTPath,
  Collection,
  JSCodeshift,
  MemberExpression,
} from "jscodeshift";
import { stateOf } from "./css.ts";
import { record } from "./report.ts";
import type { Item, ManualReason, State } from "./site.ts";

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

/**
 * import한 이름을 찾은 Identifier가 진짜 참조인지. import 지정자, `obj.colors` 같은 속성 이름,
 * `{ colors: ... }` 키, 안쪽 스코프가 다시 선언한 같은 이름은 아니다
 */
export const isReference = (path: ASTPath): boolean => {
  const node = path.node as AnyNode;
  const parent = path.parent.node as AnyNode;
  if (parent.type === "ImportSpecifier") return false;
  if (parent.type === "ExportSpecifier" && parent.local !== node) return false;
  if (parent.type === "JSXAttribute") return false;
  if ((parent.property === node || parent.key === node) && !parent.computed)
    return false;
  try {
    const scope = path.scope?.lookup(node.name as string);
    return !scope || scope.isGlobal;
  } catch {
    // ast-types는 `const [, x] = ...`처럼 빈칸이 있는 배열 구조분해에서 던진다. 스코프를 모르면 참조로 본다
    return true;
  }
};

export type MemberRef = { line: number; v1: string } & (
  | { member: ASTPath<MemberExpression> }
  | { manual: ManualReason }
);

/** import한 객체(locals)의 참조를 모두 찾는다. `colors.gray10`이 아니면(변수로 넘김, 동적 키) manual */
export const memberRefs = (
  j: JSCodeshift,
  root: Collection,
  locals: string[],
): MemberRef[] =>
  root
    .find(j.Identifier)
    .filter((p) => locals.includes(p.node.name) && isReference(p))
    .paths()
    .map((p) => {
      const line = p.node.loc?.start.line ?? 0;
      const parent = p.parent.node as AnyNode;
      if (parent.type !== "MemberExpression" || parent.object !== p.node)
        return { line, v1: p.node.name, manual: "indirect" };
      const member = p.parent as ASTPath<MemberExpression>;
      const property = member.node.property as AnyNode;
      const name = !member.node.computed
        ? (property.name as string)
        : property.type === "StringLiteral"
          ? (property.value as string)
          : undefined;
      return name === undefined
        ? { line, v1: j(member.node as never).toSource(), manual: "dynamic" }
        : { line, v1: name, member };
    });

export type TextEdit = { start: number; end: number; text: string };

/** 원본 문자열에서 바뀌는 위치만 고친다. recast로 JSX를 다시 찍으면 형제 사이 빈 줄이 사라진다(ADR 007) */
export const applyEdits = (source: string, edits: TextEdit[]): string =>
  [...edits]
    .sort((a, b) => b.start - a.start)
    .reduce((s, e) => s.slice(0, e.start) + e.text + s.slice(e.end), source);
