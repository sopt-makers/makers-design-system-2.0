// 어댑터: v1 `import { fontsObject } from '@sopt-makers/fonts'`(playground는 fonts)의 참조를 v2 typography 값으로 바꾼다.
// v1 fonts는 CSS 문자열이고 v2는 객체다. emotion 템플릿과 객체 펼치기에서는 결과가 같고, 그 밖은 manual로 남긴다.
import type { API, ASTPath, FileInfo, MemberExpression } from "jscodeshift";
import { memberOf, memberRefs, withRecord } from "../../core/ast.ts";
import { classifyTypography } from "../../core/classify.ts";
import { templateContext } from "../../core/css.ts";
import { ensureImport, print, removeImport } from "../../core/imports.ts";
import type { Item } from "../../core/site.ts";

export const parser = "tsx";
export const description =
  "v1 글자 스타일(fontsObject.BODY_2_16_R, fonts.BODY_16_R)을 v2 typography 값으로 바꿔요";

const RULE = "typography-import";
const V1_FONTS = "@sopt-makers/fonts";
const V2_TOKENS = "@sopt-mds/design-tokens";
const EXPORTS = ["fontsObject", "fonts"];

type AnyNode = { type: string; [key: string]: unknown };

/** 태그의 맨 앞 이름: css, styled.div, styled(X), styled.div.attrs() → css, styled */
const tagRoot = (tag: AnyNode): unknown => {
  let node = tag;
  while (node.type === "MemberExpression" || node.type === "CallExpression")
    node = (node.object ?? node.callee) as AnyNode;
  return node.name;
};

/** v2 객체로 바꿔도 결과가 같은 자리: 객체 펼치기, css``·styled`` 안에서 선언 한 줄을 통째로 차지하는 보간 */
const isStylePosition = (path: ASTPath<MemberExpression>): boolean => {
  const parent = path.parent.node as AnyNode;
  if (parent.type === "SpreadElement")
    return (path.parent.parent.node as AnyNode).type === "ObjectExpression";
  const holder = path.parent.parent?.node as AnyNode | undefined;
  if (
    parent.type !== "TemplateLiteral" ||
    holder?.type !== "TaggedTemplateExpression" ||
    !["css", "styled"].includes(tagRoot(holder.tag as AnyNode) as string)
  )
    return false;
  const quasis = parent.quasis as { value: { cooked: string } }[];
  const index = (parent.expressions as unknown[]).indexOf(path.node);
  const before = quasis
    .slice(0, index + 1)
    .map((q) => q.value.cooked)
    .join("0;");
  // `font: ${fonts.X}`는 v1에서도 잘못된 CSS라 사람이 고친다
  return !templateContext(before).prop;
};

export default function transform(file: FileInfo, api: API): string {
  return withRecord(RULE, file.path, () => {
    const j = api.jscodeshift;
    const root = j(file.source);
    const items: Item[] = [];
    const bindings = root
      .find(j.ImportDeclaration, { source: { value: V1_FONTS } })
      .find(j.ImportSpecifier)
      .nodes()
      .map((s) => ({
        imported: s.imported.name as string,
        local: (s.local?.name ?? s.imported.name) as string,
      }));
    const kept = bindings
      .filter((b) => !EXPORTS.includes(b.imported))
      .map((b) => b.imported);

    const pending: { member: ASTPath<MemberExpression>; v2: string }[] = [];
    const done: typeof bindings = [];
    for (const b of bindings.filter((b) => EXPORTS.includes(b.imported))) {
      let remains = false;
      for (const ref of memberRefs(j, root, [b.local])) {
        const { line, v1 } = ref;
        const item: Item =
          "manual" in ref
            ? { line, v1, status: "manual", reason: ref.manual }
            : isStylePosition(ref.member)
              ? { line, v1, ...classifyTypography(v1) }
              : { line, v1, status: "manual", reason: "unsupported-position" };
        items.push(item);
        if (
          "member" in ref &&
          (item.status === "auto" || item.status === "decided")
        )
          pending.push({ member: ref.member, v2: item.v2 });
        else remains = true;
      }
      if (!remains) done.push(b);
    }
    if (pending.length === 0) return { items, source: file.source, kept };

    const local = ensureImport(
      j,
      root,
      {
        v1Source: V1_FONTS,
        v2Source: V2_TOKENS,
        name: "typography",
        alias: "mdsTypography",
      },
      true,
    );
    for (const { member, v2 } of pending)
      member.replace(memberOf(j, local, v2));
    for (const b of done) removeImport(j, root, V1_FONTS, b.imported);
    return { items, source: print(j, root), kept };
  });
}
