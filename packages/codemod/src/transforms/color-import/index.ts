// 어댑터: v1 `import { colors } from '@sopt-makers/colors'`의 참조(colors.gray10)를 찾아 판정하고 v2 colors 값으로 바꾼다.
// 위치: 태그 템플릿(css``, styled.x``), 객체 스타일 값, 객체 값 안의 템플릿 문자열. 그 밖은 manual로 남긴다.
import type { API, ASTPath, FileInfo, MemberExpression } from "jscodeshift";
import {
  isProperty,
  keyName,
  memberOf,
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

/** 값이 놓인 자리에서 용도, 상태, 문맥을 읽는다 */
const positionOf = (start: ASTPath<MemberExpression>): Position => {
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
  const position = positionAt(path);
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

    const changes: [ASTPath<MemberExpression>, string][] = [];
    root
      .find(j.Identifier)
      .filter((p) => locals.includes(p.node.name))
      .forEach((p) => {
        const parent = p.parent.node as AnyNode;
        // import 지정자, obj.colors 같은 속성 이름, { colors: ... } 키는 참조가 아니다
        if (parent.type === "ImportSpecifier") return;
        if (
          parent.type === "MemberExpression" &&
          parent.property === p.node &&
          !parent.computed
        )
          return;
        if (isProperty(parent) && parent.key === p.node && !parent.computed)
          return;
        const line = p.node.loc?.start.line ?? 0;

        if (parent.type !== "MemberExpression" || parent.object !== p.node) {
          items.push(judge({ line, v1: p.node.name, manual: "indirect" }));
          return;
        }
        const member = p.parent as ASTPath<MemberExpression>;
        const property = member.node.property as AnyNode;
        const name = !member.node.computed
          ? (property.name as string)
          : property.type === "StringLiteral"
            ? (property.value as string)
            : undefined;
        if (name === undefined) {
          items.push(
            judge({
              line,
              v1: j(member.node as never).toSource(),
              manual: "dynamic",
            }),
          );
          return;
        }
        const item = judge({ line, v1: name, ...positionOf(member) });
        items.push(item);
        if (item.status === "auto" || item.status === "decided") {
          changes.push([member, item.v2]);
        }
      });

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
