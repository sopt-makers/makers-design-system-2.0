// 어댑터: v1 `import { IconTrash } from '@sopt-makers/icons'`를 v2 아이콘으로 바꾼다.
// 아이콘은 이름만 바뀌므로 JSX, styled(), prop 값 등 놓인 자리와 관계없이 모든 참조의 이름을 바꾼다.
import type { API, ASTPath, FileInfo } from "jscodeshift";
import {
  applyEdits,
  isReference,
  type TextEdit,
  withRecord,
} from "../../core/ast.ts";
import { classifyIcon } from "../../core/classify.ts";
import {
  ensureImport,
  print,
  quoteOf,
  removeImport,
} from "../../core/imports.ts";
import type { Check, Item, Verdict } from "../../core/site.ts";

export const parser = "tsx";
export const description =
  "v1 아이콘(IconTrash)을 v2 아이콘(IconTrashOutlined)으로 바꿔요";

const RULE = "icon-import";
const V1_ICONS = "@sopt-makers/icons";
const V2_ICONS = "@sopt-mds/icons";

type AnyNode = {
  type: string;
  start?: number | null;
  end?: number | null;
  [key: string]: unknown;
};

const V1_UI = "@sopt-makers/ui";

/** v1 컴포넌트의 prop으로 넘긴 아이콘인지(<Button RightIcon={IconX}>). v2 아이콘은 이 prop의 타입에 맞지 않는다 */
const inV1Component = (path: ASTPath, v1Ui: string[]): boolean => {
  if ((path.parent.node as AnyNode).type === "JSXOpeningElement") return false;
  for (let p = path.parent; p; p = p.parent) {
    const node = p.node as AnyNode;
    if (node.type === "JSXElement") return false;
    if (node.type !== "JSXOpeningElement") continue;
    let name = node.name as AnyNode;
    while (name.type === "JSXMemberExpression") name = name.object as AnyNode;
    return v1Ui.includes(name.name as string);
  }
  return false;
};

const SIZE = /\b(width|height|size)\b/i;
// colors.stroke.x가 아니라 `stroke: ...` 선언이나 stroke={...} 속성
const STROKE = /(?<![.\w-])stroke['"]?\s*[:=]/;

/** 크기나 stroke를 읽을 수 있는 자리(<Icon />, const W = styled(Icon)...)의 코드. 그 밖은 undefined */
const styledText = (path: ASTPath, source: string): string | undefined => {
  let node = path.parent.node as AnyNode;
  if (node.type === "CallExpression") {
    if ((node.callee as AnyNode).name !== "styled") return undefined;
    let p: ASTPath = path.parent;
    while (/^(Call|TaggedTemplate)Expression$/.test(p.parent.node.type))
      p = p.parent;
    node = p.node as AnyNode;
  } else if (node.type !== "JSXOpeningElement") return undefined;
  return source.slice(node.start ?? 0, node.end ?? 0);
};

export default function transform(file: FileInfo, api: API): string {
  return withRecord(RULE, file.path, () => {
    const j = api.jscodeshift;
    const root = j(file.source);
    const items: Item[] = [];
    const bindings = root
      .find(j.ImportDeclaration, { source: { value: V1_ICONS } })
      .find(j.ImportSpecifier)
      .nodes()
      .map((s) => ({
        line: s.loc?.start.line ?? 0,
        imported: s.imported.name as string,
        local: (s.local?.name ?? s.imported.name) as string,
      }));
    if (bindings.length === 0) return { items, source: file.source };

    const v1Ui = root
      .find(j.ImportDeclaration, { source: { value: V1_UI } })
      .find(j.ImportSpecifier)
      .nodes()
      .map((s) => (s.local?.name ?? s.imported.name) as string);
    // `const Fab = styled(Button)` 래퍼도 v1 컴포넌트다
    for (const m of file.source.matchAll(/\bconst (\w+) = styled\((\w+)[,)]/g))
      if (v1Ui.includes(m[2] ?? "")) v1Ui.push(m[1] ?? "");
    // `path { stroke }`는 어느 아이콘에 걸리는지 알 수 없어 파일 단위로 본다
    const pathStroke = /\bpath\b[^{}]*\{[^}]*\bstroke['"]?\s*:/.test(
      file.source,
    );
    const edits: TextEdit[] = [];
    const done: { v1: string; v2: string }[] = [];
    const spec = (name: string) => ({
      v1Source: V1_ICONS,
      v2Source: V2_ICONS,
      name,
      alias: `Mds${name}`,
      after: V1_ICONS,
    });

    for (const { line, imported, local } of bindings) {
      const refs = root
        .find(j.Identifier, { name: local })
        .filter((p) => isReference(p))
        .paths();
      const mapped = classifyIcon(imported);
      const found = mapped.status === "auto" || mapped.status === "decided";
      // 다시 export한 이름은 다른 파일이 쓰므로 바꾸지 않는다
      const verdict: Verdict = refs.some(
        (p) => (p.parent.node as AnyNode).type === "ExportSpecifier",
      )
        ? { status: "manual", reason: "indirect" }
        : found && refs.some((p) => inV1Component(p, v1Ui))
          ? { status: "manual", reason: "v1-component" }
          : mapped;
      const changed = verdict.status === "auto" || verdict.status === "decided";
      const checkOf = (path: ASTPath): Check | undefined => {
        if (!changed) return undefined;
        const text = styledText(path, file.source);
        if (pathStroke || (text && STROKE.test(text))) return "icon-stroke";
        return text !== undefined && !SIZE.test(text) ? "icon-size" : undefined;
      };
      // 닫는 태그(</Icon>)는 여는 태그와 한 건이다
      for (const p of refs) {
        if ((p.parent.node as AnyNode).type === "JSXClosingElement") continue;
        const check = checkOf(p);
        items.push({
          line: p.node.loc?.start.line ?? line,
          v1: imported,
          ...verdict,
          ...(check ? { check } : {}),
        });
      }
      if (refs.length === 0) items.push({ line, v1: imported, ...verdict });
      if (!changed) continue;

      const v2 = ensureImport(j, root, spec(verdict.v2), false);
      done.push({ v1: imported, v2: verdict.v2 });
      if (v2 === local) continue;
      for (const p of refs) {
        const node = p.node as unknown as AnyNode;
        const parent = p.parent.node as AnyNode;
        const { start, end } = node;
        if (typeof start !== "number" || typeof end !== "number") continue;
        // 줄여 쓴 `{ IconTrash }`는 키를 유지한다
        const text = parent.shorthand ? `${local}: ${v2}` : v2;
        edits.push({ start, end, text });
      }
    }
    if (done.length === 0) return { items, source: file.source };

    // 참조는 문자열로 고치고 import만 다시 파싱해서 고친다(ADR 007)
    const next = j(applyEdits(file.source, edits));
    for (const { v2 } of done) ensureImport(j, next, spec(v2), false);
    for (const { v1 } of done) removeImport(j, next, V1_ICONS, v1);
    return { items, source: print(j, next, quoteOf(j, root)) };
  });
}
