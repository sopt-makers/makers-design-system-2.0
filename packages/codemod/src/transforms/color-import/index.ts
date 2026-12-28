// 어댑터: v1 `import { colors } from '@sopt-makers/colors'`의 참조(colors.gray10)를 찾아 판정하고 v2 colors 값으로 바꾼다.
// 위치: 태그 템플릿(css``, styled.x``), 객체 스타일 값, 객체 값 안의 템플릿 문자열. 그 밖은 manual로 남긴다.
import { dirname, join } from "node:path/posix";
import type {
  API,
  ASTPath,
  Collection,
  FileInfo,
  JSCodeshift,
  MemberExpression,
} from "jscodeshift";
import {
  isProperty,
  keyName,
  memberOf,
  memberRefs,
  objectState,
  withRecord,
} from "../../core/ast.ts";
import { judge } from "../../core/classify.ts";
import {
  inGradient,
  stateOf,
  templateContext,
  usageOf,
} from "../../core/css.ts";
import {
  ensureV2Colors,
  removeV1Colors,
  print,
  v1Locals,
} from "../../core/imports.ts";
import type { Item, ManualReason, Site } from "../../core/site.ts";

export const parser = "tsx";
export const description =
  "v1 colors import 참조(colors.gray10)를 v2 colors 값으로 바꿔요";

const RULE = "color-import";

type AnyNode = { type: string; [key: string]: unknown };
type Position = Omit<Site, "line" | "v1">;

const manual = (reason: ManualReason): Position => ({ manual: reason });

const fromProperty = (prop: string, extra: Position = {}): Position => {
  const usage = usageOf(prop);
  return usage === "fg" || usage === "bg" || usage === "stroke"
    ? { usage, ...extra }
    : manual(usage);
};

/** playground 공용 Text. color prop을 CSS color에만 쓴다. 이름이 같은 다른 Text가 있어 경로로 구분한다 */
const SHARED_TEXT = /(^|\/)components\/common\/Text$/;

/** 이 파일에서 공용 Text를 가리키는 이름 */
const textLocals = (j: JSCodeshift, root: Collection, file: string) =>
  root
    .find(j.ImportDeclaration)
    .filter(({ node }) => {
      const source = String(node.source.value);
      return SHARED_TEXT.test(
        source.startsWith(".") ? join(dirname(file), source) : source,
      );
    })
    .find(j.ImportDefaultSpecifier)
    .nodes()
    .map((s) => s.local?.name as string);

/** `<Text color={여기}>`인지 */
const isTextColor = (path: ASTPath, texts: string[]): boolean => {
  if ((path.parent.node as AnyNode).type !== "JSXExpressionContainer")
    return false;
  const attribute = path.parent.parent.node as AnyNode;
  const element = path.parent.parent.parent.node as AnyNode;
  return (
    attribute.type === "JSXAttribute" &&
    (attribute.name as AnyNode).name === "color" &&
    texts.includes((element.name as AnyNode).name as string)
  );
};

/** 값이 놓인 자리에서 용도, 상태, 문맥을 읽는다 */
const positionOf = (
  start: ASTPath<MemberExpression>,
  texts: string[],
): Position => {
  // 삼항·논리식의 값 쪽(조건 쪽 제외)이면 식 전체가 놓인 자리로 올라간다
  let path: ASTPath = start;
  for (;;) {
    const p = path.parent.node as AnyNode;
    const isBranch =
      (p.type === "ConditionalExpression" && p.test !== path.node) ||
      (p.type === "LogicalExpression" &&
        (p.operator !== "&&" || p.right === path.node));
    if (!isBranch) break;
    path = path.parent;
  }
  const branch = path !== start;
  // 템플릿 보간의 화살표 함수 `${(p) => ...}`는 함수가 놓인 자리로 본다
  const fn = path.parent.node as AnyNode;
  if (
    fn.type === "ArrowFunctionExpression" &&
    fn.body === path.node &&
    (path.parent.parent.node as AnyNode).type === "TemplateLiteral"
  ) {
    path = path.parent;
  }
  const position: Position = isTextColor(path, texts)
    ? { usage: "fg", state: "default" }
    : positionAt(path);
  return branch && !position.manual ? { ...position, branch } : position;
};

const positionAt = (path: ASTPath): Position => {
  const parent = path.parent.node as AnyNode;
  const node = path.node;

  if (parent.type === "TemplateLiteral") {
    const quasis = parent.quasis as { value: { cooked: string } }[];
    const index = (parent.expressions as unknown[]).indexOf(node);
    const before = quasis
      .slice(0, index + 1)
      .map((q) => q.value.cooked)
      .join("0");
    const holder = path.parent.parent.node as AnyNode;
    if (holder.type === "TaggedTemplateExpression") {
      const ctx = templateContext(before);
      const state = stateOf(ctx.selectors);
      if (!ctx.prop) return manual("unknown-property");
      if (!state) return manual("mixed-state");
      return fromProperty(ctx.prop, {
        state,
        ...(ctx.gradient ? { context: "gradient" } : {}),
      });
    }
    if (isProperty(holder) && holder.value === parent) {
      return propertyPosition(path.parent, holder, before);
    }
    return manual("unsupported-position");
  }

  if (isProperty(parent) && parent.value === node) {
    return propertyPosition(path, parent, "");
  }
  if (
    parent.type === "ConditionalExpression" ||
    parent.type === "LogicalExpression"
  ) {
    return manual("conditional");
  }
  if (
    parent.type === "CallExpression" ||
    parent.type === "VariableDeclarator" ||
    parent.type === "ArrowFunctionExpression" ||
    parent.type === "ReturnStatement" ||
    parent.type === "AssignmentExpression"
  ) {
    return manual("indirect");
  }
  return manual("unsupported-position");
};

/** valuePath: 속성 값 자리(멤버 식 또는 템플릿 문자열) */
const propertyPosition = (
  valuePath: ASTPath,
  prop: AnyNode,
  valueBefore: string,
): Position => {
  const key = keyName(prop);
  if (key === undefined) return manual("dynamic");
  const state = objectState(valuePath);
  if (state === "mixed-state" || state === "dynamic") return manual(state);
  return fromProperty(key, {
    state,
    ...(inGradient(valueBefore) ? { context: "gradient" } : {}),
  });
};

export default function transform(file: FileInfo, api: API): string {
  return withRecord(RULE, file.path, () => {
    const j = api.jscodeshift;
    const root = j(file.source);
    const locals = v1Locals(j, root);
    const items: Item[] = [];
    if (locals.length === 0) return { items, source: file.source };

    const texts = textLocals(j, root, file.path);
    const changes: [ASTPath<MemberExpression>, string][] = [];
    for (const ref of memberRefs(j, root, locals)) {
      if ("manual" in ref) {
        items.push(judge(ref));
        continue;
      }
      const { member, ...site } = ref;
      const item = judge({ ...site, ...positionOf(member, texts) });
      items.push(item);
      if (item.status === "auto" || item.status === "decided") {
        changes.push([member, item.v2]);
      }
    }

    if (changes.length === 0) return { items, source: file.source };
    // 바꾸지 못한 참조가 있으면 v1 colors import가 남는다
    const v1Remains = items.some(
      (i) => i.status !== "auto" && i.status !== "decided",
    );
    const local = ensureV2Colors(j, root, v1Remains);
    for (const [member, token] of changes) {
      member.replace(memberOf(j, local, token));
    }
    if (!v1Remains) removeV1Colors(j, root);
    return { items, source: print(j, root) };
  });
}
