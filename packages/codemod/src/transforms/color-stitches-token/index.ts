// 어댑터: stitches 스타일 객체의 v1 테마 토큰 문자열('$gray10', '1px solid $gray600')을 판정하고 v2 colors 값으로 바꾼다.
// crew stitches.config는 v1 colors를 theme.colors에 펼쳐 넣으므로 '$gray10'은 v1 값이다.
// v1에 없는 이름($black60_trans, $1 등)은 건드리지 않고 기록하지도 않는다.
import type {
  API,
  ASTPath,
  FileInfo,
  StringLiteral,
  TemplateLiteral,
} from "jscodeshift";
import {
  isProperty,
  keyName,
  memberOf,
  objectState,
  withRecord,
} from "../../core/ast.ts";
import { isV1Color, judge } from "../../core/classify.ts";
import { inGradient, usageOf } from "../../core/css.ts";
import { ensureV2Colors, print } from "../../core/imports.ts";
import type { Item, ManualReason, Site } from "../../core/site.ts";

export const parser = "tsx";
export const description =
  "stitches 테마 토큰 문자열('$gray10')을 v2 colors 값으로 바꿔요";

const RULE = "color-stitches-token";
// $$name(지역 토큰)과 $scale$name의 두 번째 $는 토큰이 아니다
const TOKEN = /(?<![\w$-])\$([A-Za-z][\w-]*)/g;
const HAS_TOKEN = /\$[A-Za-z]/;

type AnyNode = { type: string; [key: string]: unknown };
type Part = { text: string } | { expr: unknown };

/** 문자열이 놓인 자리 → 용도/상태, 또는 manual 이유 */
const positionOf = (
  path: ASTPath,
): { key: string; site: Omit<Site, "line" | "v1"> } | ManualReason => {
  const parent = path.parent.node as AnyNode;
  if (isProperty(parent) && parent.value === path.node) {
    const key = keyName(parent);
    if (key === undefined) return "dynamic";
    const state = objectState(path);
    if (state === "mixed-state" || state === "dynamic") return state;
    return { key, site: { state } };
  }
  if (
    parent.type === "ConditionalExpression" ||
    parent.type === "LogicalExpression"
  ) {
    return "conditional";
  }
  return "unsupported-position";
};

const escapeRaw = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");

export default function transform(file: FileInfo, api: API): string {
  return withRecord(RULE, file.path, () => {
    const j = api.jscodeshift;
    const root = j(file.source);
    const items: Item[] = [];
    let changed = false;
    // v2 이름은 처음 바꿀 때 정한다. v1 colors import가 남아 있으면(color-import가 다 못 바꿈) 별칭을 쓴다
    let local: string | undefined;
    const v2Name = () => {
      local ??= ensureV2Colors(j, root, true);
      return local;
    };

    /** 텍스트 조각들에서 v1 토큰을 찾아 판정하고, 바꿀 토큰은 식 조각으로 나눈다 */
    const visit = (path: ASTPath, parts: Part[]): Part[] | undefined => {
      const line =
        (path.node as { loc?: { start: { line: number } } }).loc?.start.line ??
        0;
      const position = positionOf(path);
      let touched = false;
      let before = "";
      const out = parts.flatMap((part): Part[] => {
        if (!("text" in part)) {
          before += "0";
          return [part];
        }
        const pieces: Part[] = [];
        let last = 0;
        for (const m of part.text.matchAll(TOKEN)) {
          const name = m[1] ?? "";
          if (!isV1Color(name)) continue;
          const at = m.index ?? 0;
          let site: Site;
          if (typeof position === "string") {
            site = { line, v1: name, manual: position };
          } else {
            const usage = usageOf(position.key);
            site =
              usage === "fg" || usage === "bg" || usage === "stroke"
                ? {
                    line,
                    v1: name,
                    usage,
                    ...position.site,
                    ...(inGradient(before + part.text.slice(0, at))
                      ? { context: "gradient" as const }
                      : {}),
                  }
                : { line, v1: name, manual: usage };
          }
          const item = judge(site);
          items.push(item);
          if (item.status !== "auto" && item.status !== "decided") continue;
          pieces.push({ text: part.text.slice(last, at) });
          pieces.push({ expr: memberOf(j, v2Name(), item.v2) });
          last = at + m[0].length;
          touched = true;
        }
        before += part.text;
        return [...pieces, { text: part.text.slice(last) }];
      });
      return touched ? out : undefined;
    };

    /** 조각들을 하나의 식으로: 토큰 하나뿐이면 멤버 식, 아니면 템플릿 문자열 */
    const build = (parts: Part[]) => {
      const merged: Part[] = [];
      for (const p of parts) {
        const prev = merged.at(-1);
        if ("text" in p && prev && "text" in prev) prev.text += p.text;
        else merged.push("text" in p ? { ...p } : p);
      }
      const exprs = merged.filter((p) => !("text" in p));
      const texts = merged.filter((p) => "text" in p);
      if (exprs.length === 1 && texts.every((t) => t.text === "")) {
        return (exprs[0] as { expr: never }).expr;
      }
      const quasis: string[] = [];
      const expressions: never[] = [];
      let text = "";
      for (const p of merged) {
        if ("text" in p) text += p.text;
        else {
          quasis.push(text);
          text = "";
          expressions.push(p.expr as never);
        }
      }
      quasis.push(text);
      return j.templateLiteral(
        quasis.map((raw, i) =>
          j.templateElement({ raw, cooked: raw }, i === quasis.length - 1),
        ),
        expressions,
      );
    };

    // 바꾸기 전에 모두 모은다. 바꾼 결과(새 템플릿 문자열)를 다시 판정하지 않도록
    const strings = root.find(j.StringLiteral).paths();
    const templates = root.find(j.TemplateLiteral).paths();

    strings.forEach((path: ASTPath<StringLiteral>) => {
      const parent = path.parent.node as AnyNode;
      if (
        parent.type === "ImportDeclaration" ||
        parent.type === "ExportNamedDeclaration"
      )
        return;
      if (isProperty(parent) && parent.key === path.node) return;
      if (!HAS_TOKEN.test(path.node.value)) return;
      const parts = visit(path, [{ text: escapeRaw(path.node.value) }]);
      if (parts) {
        path.replace(build(parts));
        changed = true;
      }
    });

    templates.forEach((path: ASTPath<TemplateLiteral>) => {
      if ((path.parent.node as AnyNode).type === "TaggedTemplateExpression")
        return;
      const { quasis, expressions } = path.node;
      if (!quasis.some((q) => HAS_TOKEN.test(q.value.raw))) return;
      const parts: Part[] = quasis.flatMap((q, i) =>
        i < expressions.length
          ? [{ text: q.value.raw }, { expr: expressions[i] }]
          : [{ text: q.value.raw }],
      );
      const next = visit(path, parts);
      if (next) {
        path.replace(build(next));
        changed = true;
      }
    });

    return {
      items,
      source: changed ? print(j, root) : file.source,
    };
  });
}
