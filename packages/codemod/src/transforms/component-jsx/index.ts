// 어댑터: v1 `@sopt-makers/ui` import 바인딩의 참조를 찾아 판정하고, 바꿀 수 있는 JSX 요소를 v2 `@sopt-mds/ui` 컴포넌트로 바꾼다.
// 요소(<Button>)는 core/component.ts가 판정한다. 하위 컴포넌트(<Dialog.Title>), 훅 호출, JSX 밖 참조는 바꾸지 않고 manual로 남긴다.
// `const W = styled(Button)`로 감싼 래퍼는 W 요소가 모두 바뀔 수 있을 때만 styled(ActionButton)과 W 요소를 함께 바꾼다.
import type {
  API,
  ASTPath,
  FileInfo,
  JSCodeshift,
  JSXAttribute,
  JSXElement,
  JSXOpeningElement,
  JSXSpreadAttribute,
} from "jscodeshift";
import { withRecord } from "../../core/ast.ts";
import { type Attr, type Change, judgeElement } from "../../core/component.ts";
import {
  ensureImport,
  print,
  quoteOf,
  removeImport,
} from "../../core/imports.ts";
import type { Item } from "../../core/site.ts";
import { lookupComponent } from "../../maps/component.ts";

export const parser = "tsx";
export const command = "component";
export const description =
  "v1 @sopt-makers/ui 컴포넌트 요소(<Button>)를 v2 @sopt-mds/ui 컴포넌트로 바꿔요";

const RULE = "component-jsx";
const V1_UI = "@sopt-makers/ui";
const V2_UI = "@sopt-mds/ui";

type AnyNode = { type: string; [key: string]: unknown };
type Binding = { local: string; imported: string };

type TextEdit = { start: number; end: number; text: string };
type Ranged = { start?: number | null; end?: number | null };
const at = (node: unknown) => node as Ranged & AnyNode;
const textOf = (source: string, node: unknown) =>
  source.slice(at(node).start ?? 0, at(node).end ?? 0);

const attrOf =
  (source: string) =>
  (a: JSXAttribute | JSXSpreadAttribute): Attr => {
    if (a.type === "JSXSpreadAttribute") return { kind: "spread" };
    const name =
      a.name.type === "JSXIdentifier"
        ? a.name.name
        : `${a.name.namespace.name}:${a.name.name.name}`;
    const v = a.value as AnyNode | null;
    if (!v) return { kind: "other", name };
    if (v.type === "StringLiteral")
      return {
        kind: "literal",
        name,
        value: v.value as string,
        expr: textOf(source, v),
      };
    const e = (
      v.type === "JSXExpressionContainer" ? v.expression : v
    ) as AnyNode;
    const expr = textOf(source, e);
    if (e.type === "StringLiteral" || e.type === "NumericLiteral")
      return { kind: "literal", name, value: String(e.value), expr };
    if (e.type === "Identifier")
      return { kind: "identifier", name, id: e.name as string, expr };
    return { kind: "other", name, expr };
  };

/** 새로 쓰는 JSX 문자열 속성은 파일의 첫 JSX 문자열 속성 따옴표를 따른다. 없으면 import 따옴표 */
const jsxQuote = (j: JSCodeshift, root: ReturnType<JSCodeshift>): string => {
  const raw = root
    .find(j.JSXAttribute)
    .nodes()
    .map((a) => (a.value as { extra?: { raw?: string } } | null)?.extra?.raw)
    .find((r) => r?.startsWith("'") || r?.startsWith('"'));
  return raw?.[0] ?? (quoteOf(j, root) === "single" ? "'" : '"');
};

/**
 * 요소 하나를 바꾸는 문자열 편집. recast로 다시 찍으면 `return ( <JSX> )` 안의 형제 사이 빈 줄이 사라져서
 * JSX는 원본 문자열에서 바뀌는 위치만 고친다
 */
const editsOf = (
  source: string,
  path: ASTPath<JSXOpeningElement>,
  change: Change,
  /** 태그 이름. 래퍼(<Wide>)는 태그를 두고 styled() 인자를 바꾸므로 없다 */
  local: string | undefined,
  quote: string,
): TextEdit[] => {
  const out: TextEdit[] = [];
  const replace = (node: unknown, text: string) => {
    const n = at(node);
    out.push({ start: n.start ?? 0, end: n.end ?? 0, text });
  };
  const opening = path.node;
  const closing = (path.parent.node as JSXElement).closingElement;
  if (local) {
    replace(opening.name, local);
    if (closing) replace(closing.name, local);
  }

  const attrs = opening.attributes ?? [];
  const typeArgs = (opening as { typeParameters?: unknown }).typeParameters;
  let prevEnd = at(typeArgs ?? opening.name).end ?? 0;
  for (const a of attrs) {
    const end = at(a).end ?? 0;
    const edit =
      a.type === "JSXAttribute" && a.name.type === "JSXIdentifier"
        ? change.edits.get(a.name.name)
        : undefined;
    if (a.type === "JSXAttribute" && edit !== undefined) {
      if (edit === null) {
        // 앞 공백까지 지워 줄이 비지 않게 한다
        out.push({ start: prevEnd, end, text: "" });
      } else {
        replace(a.name, edit.prop);
        const v = at(a.value);
        if (edit.element && v?.type === "JSXExpressionContainer") {
          replace(v.expression, `<${at(v.expression).name} />`);
        } else if (edit.when && v) {
          const value =
            v.type === "JSXExpressionContainer"
              ? textOf(source, v.expression)
              : textOf(source, v);
          replace(v, `{${edit.when} ? ${value} : undefined}`);
        } else if (edit.value !== undefined) {
          const raw = (v?.extra as { raw?: string } | undefined)?.raw;
          const q = v?.type === "StringLiteral" && raw ? raw[0] : quote;
          if (!(v?.type === "StringLiteral" && v.value === edit.value))
            replace(v, `${q}${edit.value}${q}`);
        }
      }
    }
    prevEnd = end;
  }
  if (change.added.length)
    out.push({
      start: prevEnd,
      end: prevEnd,
      text: change.added
        .map(({ prop, value }) =>
          value === true ? ` ${prop}` : ` ${prop}=${quote}${value}${quote}`,
        )
        .join(""),
    });
  return out;
};

const applyEdits = (source: string, edits: TextEdit[]) =>
  [...edits]
    .sort((a, b) => b.start - a.start)
    .reduce((s, e) => s.slice(0, e.start) + e.text + s.slice(e.end), source);

/**
 * `const W = styled(X)`...``, `styled(X)({})`, `styled(X, {})`의 W. p는 X 식별자.
 * export한 래퍼는 다른 파일에서 쓸 수 있어 보지 않는다. init은 스타일까지 포함한 styled() 식
 */
const wrapperOf = (p: ASTPath): { name: string; init: unknown } | undefined => {
  const call = p.parent.node as AnyNode;
  const callee = call.callee as AnyNode | undefined;
  if (
    call.type !== "CallExpression" ||
    (call.arguments as unknown[])[0] !== p.node ||
    callee?.type !== "Identifier" ||
    callee.name !== "styled"
  )
    return undefined;
  let q: ASTPath = p.parent;
  for (;;) {
    const parent = q.parent.node as AnyNode;
    const wraps =
      (parent.type === "TaggedTemplateExpression" && parent.tag === q.node) ||
      (parent.type === "CallExpression" && parent.callee === q.node);
    if (!wraps) break;
    q = q.parent;
  }
  const decl = q.parent.node as AnyNode;
  const id = decl.id as AnyNode | undefined;
  if (
    decl.type !== "VariableDeclarator" ||
    decl.init !== q.node ||
    id?.type !== "Identifier"
  )
    return undefined;
  if (
    (q.parent.parent.parent?.node as AnyNode)?.type === "ExportNamedDeclaration"
  )
    return undefined;
  return { name: id.name as string, init: q.node };
};

/** name을 JSX 태그 말고 다른 곳에서 참조하는지(선언, 속성 이름 제외) */
const usedOutsideJsx = (
  j: JSCodeshift,
  root: ReturnType<JSCodeshift>,
  name: string,
): boolean =>
  root.find(j.Identifier, { name }).some((p) => {
    if ((p.node as unknown as AnyNode).type === "JSXIdentifier") return false;
    const parent = p.parent.node as AnyNode;
    if (parent.type === "VariableDeclarator" && parent.id === p.node)
      return false;
    if (
      (parent.type === "MemberExpression" ||
        parent.type === "ObjectProperty") &&
      (parent.property === p.node || parent.key === p.node) &&
      !parent.computed
    )
      return false;
    return true;
  });

/** 조상 JSX 요소 중 같은 바인딩(local, local.X)의 요소가 있는지 */
const insideSame = (path: ASTPath, local: string): boolean => {
  for (let p = path.parent?.parent; p; p = p.parent) {
    const node = p.node as AnyNode;
    if (node.type !== "JSXElement") continue;
    const name = (node.openingElement as JSXOpeningElement)
      .name as unknown as AnyNode;
    const root =
      name.type === "JSXMemberExpression" ? (name.object as AnyNode) : name;
    if (root.type === "JSXIdentifier" && root.name === local) return true;
  }
  return false;
};

export default function transform(file: FileInfo, api: API): string {
  return withRecord(RULE, file.path, () => {
    const j = api.jscodeshift;
    const root = j(file.source);
    const items: Item[] = [];
    const kept: string[] = [];

    const bindings: Binding[] = root
      .find(j.ImportDeclaration, { source: { value: V1_UI } })
      .filter((p) => p.node.importKind !== "type")
      .find(j.ImportSpecifier)
      // `import { type X }`는 타입 참조뿐이라 바꾸지 않는다
      .filter((p) => (p.node as { importKind?: string }).importKind !== "type")
      .nodes()
      .map((s) => ({
        local: (s.local?.name ?? s.imported.name) as string,
        imported: s.imported.name as string,
      }));
    if (bindings.length === 0) return { items, source: file.source };

    type Use = { path: ASTPath<JSXOpeningElement>; change: Change };
    // ref가 있으면 래퍼: 태그 대신 styled(ref)의 ref를 v2 이름으로 바꾼다
    const pending: {
      binding: Binding;
      tag: string;
      uses: Use[];
      ref?: ASTPath;
    }[] = [];
    const wrappers: {
      binding: Binding;
      name: string;
      init: unknown;
      ref: ASTPath;
    }[] = [];
    const attrsOf = (path: ASTPath<JSXOpeningElement>) =>
      (path.node.attributes ?? []).map(attrOf(file.source));
    // 바꾸지 못한 참조가 남는 바인딩. 남으면 v1 import 지정자를 지우지 않는다
    const remains = new Set<string>();
    const lineOf = (node: { loc?: { start: { line: number } } | null }) =>
      node.loc?.start.line ?? 0;
    const other = (b: Binding, line: number, v1: string, member = false) => {
      remains.add(b.local);
      const c = lookupComponent(b.imported);
      if (c.status === "keep") kept.push(b.imported);
      else if (c.status === "manual")
        items.push({ line, v1, status: "manual", reason: c.reason });
      else if (c.status === "undecided")
        items.push({ line, v1, status: "undecided", reason: "no-mapping" });
      else
        items.push({
          line,
          v1,
          status: "manual",
          reason: member ? "compound" : "non-jsx",
        });
    };

    for (const b of bindings) {
      root.find(j.JSXOpeningElement).forEach((path) => {
        const name = path.node.name;
        if (
          name.type === "JSXMemberExpression" &&
          name.object.type === "JSXIdentifier" &&
          name.object.name === b.local
        ) {
          // 같은 컴포넌트 요소 안의 하위 요소(SelectV2.Root 안의 SelectV2.Menu)는 바깥 요소 한 건으로 센다
          if (insideSame(path, b.local)) {
            remains.add(b.local);
            return;
          }
          other(
            b,
            lineOf(path.node),
            `${b.imported}.${name.property.name}`,
            true,
          );
          return;
        }
        if (name.type !== "JSXIdentifier" || name.name !== b.local) return;
        const r = judgeElement(b.imported, attrsOf(path));
        if (r.keep) {
          remains.add(b.local);
          kept.push(b.imported);
          return;
        }
        items.push({
          line: lineOf(path.node),
          v1: r.v1,
          ...r.verdict,
          ...(r.check ? { check: r.check } : {}),
        });
        if (r.change)
          pending.push({
            binding: b,
            tag: r.change.tag,
            uses: [{ path, change: r.change }],
          });
        else remains.add(b.local);
      });

      root.find(j.Identifier, { name: b.local }).forEach((p) => {
        // ast-types에서 JSXIdentifier도 Identifier라서 같이 찾힌다. JSX는 위에서 봤다
        if ((p.node as unknown as AnyNode).type === "JSXIdentifier") return;
        const parent = p.parent.node as AnyNode;
        // import 지정자, obj.Button 같은 속성 이름, { Button: ... } 키는 참조가 아니다
        if (parent.type === "ImportSpecifier") return;
        if (
          (parent.type === "MemberExpression" ||
            parent.type === "OptionalMemberExpression") &&
          parent.property === p.node &&
          !parent.computed
        )
          return;
        if (
          (parent.type === "ObjectProperty" || parent.type === "Property") &&
          parent.key === p.node &&
          !parent.computed
        )
          return;
        const wrapper =
          lookupComponent(b.imported).status === "auto"
            ? wrapperOf(p)
            : undefined;
        if (wrapper) {
          wrappers.push({ binding: b, ...wrapper, ref: p });
          return;
        }
        const call =
          parent.type === "CallExpression" && parent.callee === p.node;
        const sub =
          parent.type === "MemberExpression" &&
          parent.object === p.node &&
          !parent.computed
            ? `.${(parent.property as AnyNode).name}`
            : "";
        other(
          b,
          lineOf(p.node),
          call ? `${b.imported}()` : `${b.imported}${sub}`,
        );
      });
    }

    // 래퍼는 같은 래퍼를 쓰는 요소가 모두 바뀔 수 있을 때만 함께 바꾼다(styled() 인자가 하나라서)
    for (const { binding: b, name, init, ref } of wrappers) {
      const line = lineOf(ref.node as { loc?: { start: { line: number } } });
      const uses = root
        .find(j.JSXOpeningElement)
        .filter(
          (path) =>
            path.node.name.type === "JSXIdentifier" &&
            path.node.name.name === name,
        )
        .paths()
        .map((path) => ({ path, r: judgeElement(b.imported, attrsOf(path)) }));
      if (uses.length === 0 || usedOutsideJsx(j, root, name)) {
        other(b, line, `styled(${b.imported}) ${name}`);
        continue;
      }
      const ok = uses.every(({ r }) => !r.keep && r.change);
      // v2의 상태 셀렉터(:not(:disabled):not([aria-disabled]):hover)가 래퍼의 &:hover보다 우선순위가 높다
      const styled = /:(hover|active)\b/.test(textOf(file.source, init))
        ? ("wrapper-state" as const)
        : undefined;
      for (const { path, r } of uses) {
        if (r.keep) continue;
        const label = `${r.v1} (${name})`;
        const useLine = lineOf(path.node);
        if (ok || !r.change) {
          const check = ok ? (r.check ?? styled) : undefined;
          items.push({
            line: useLine,
            v1: label,
            ...r.verdict,
            ...(check ? { check } : {}),
          });
        } else
          items.push({
            line: useLine,
            v1: label,
            status: "manual",
            reason: "shared-wrapper",
          });
      }
      if (!ok) {
        remains.add(b.local);
        if (uses.some(({ r }) => r.keep)) kept.push(b.imported);
        continue;
      }
      const changes = uses.flatMap(({ path, r }) =>
        !r.keep && r.change ? [{ path, change: r.change }] : [],
      );
      pending.push({
        binding: b,
        tag: changes[0]?.change.tag ?? b.imported,
        uses: changes,
        ref,
      });
    }

    if (pending.length === 0) return { items, source: file.source, kept };

    const quote = jsxQuote(j, root);
    const importQuote = quoteOf(j, root);
    const spec = (tag: string) => ({
      v1Source: V1_UI,
      v2Source: V2_UI,
      name: tag,
      alias: `Mds${tag}`,
      after: V1_UI,
    });
    // 로컬 이름(별칭 여부)을 원본 AST에서 정하고, JSX는 문자열로 고친 뒤 import만 다시 파싱해서 고친다
    const edits = pending.flatMap(({ binding, tag, uses, ref }) => {
      const local = ensureImport(
        j,
        root,
        spec(tag),
        remains.has(binding.local),
      );
      const own = ref
        ? [
            {
              start: at(ref.node).start ?? 0,
              end: at(ref.node).end ?? 0,
              text: local,
            },
          ]
        : [];
      return [
        ...own,
        ...uses.flatMap(({ path, change }) =>
          editsOf(file.source, path, change, ref ? undefined : local, quote),
        ),
      ];
    });
    const next = j(applyEdits(file.source, edits));
    const done = new Set<string>();
    for (const { binding, tag } of pending) {
      ensureImport(j, next, spec(tag), remains.has(binding.local));
      done.add(binding.imported);
    }
    for (const b of bindings) {
      if (done.has(b.imported) && !remains.has(b.local))
        removeImport(j, next, V1_UI, b.imported);
    }
    return { items, source: print(j, next, importQuote), kept };
  });
}
