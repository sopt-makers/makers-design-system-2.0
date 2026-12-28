// import 처리: v2 import를 보장하고, 안 쓰게 된 v1 import를 지운다.
// v1(@sopt-makers/colors)과 v2(@sopt-mds/design-tokens)가 둘 다 colors를 export하고,
// 컴포넌트도 v1(@sopt-makers/ui)과 v2(@sopt-mds/ui)에 같은 이름(Tag 등)이 있으므로 이름이 아니라 import 출처로 구분한다.
import type { Collection, JSCodeshift } from "jscodeshift";

export const V1_SOURCE = "@sopt-makers/colors";
export const V2_SOURCE = "@sopt-mds/design-tokens";
/** v1 colors가 남아 이름이 겹칠 때 쓰는 v2 별칭 */
export const V2_ALIAS = "mdsColors";

/** v1 출처의 name을 v2 출처의 name으로 옮긴다. 이름이 겹치면 alias를 쓴다 */
export type ImportSpec = {
  v1Source: string;
  v2Source: string;
  name: string;
  alias: string;
  /** 새 import 문을 이 출처의 마지막 import 바로 뒤에 둔다. 없으면 마지막 import 뒤 */
  after?: string;
};

const COLORS: ImportSpec = {
  v1Source: V1_SOURCE,
  v2Source: V2_SOURCE,
  name: "colors",
  alias: V2_ALIAS,
};

type AnyNode = { type: string; [key: string]: unknown };

/** v1 `import { colors as X }`의 로컬 이름들 */
export const v1Locals = (j: JSCodeshift, root: Collection): string[] =>
  root
    .find(j.ImportDeclaration, { source: { value: V1_SOURCE } })
    .find(j.ImportSpecifier, { imported: { name: "colors" } })
    .nodes()
    .map((s) => (s.local?.name ?? s.imported.name) as string);

const DECLARES: Record<string, string> = {
  ImportSpecifier: "local",
  ImportDefaultSpecifier: "local",
  ImportNamespaceSpecifier: "local",
  VariableDeclarator: "id",
  FunctionDeclaration: "id",
  ClassDeclaration: "id",
};

/** 파일 안에서 name을 선언하는 곳이 있는지(안쪽 스코프와 함수 인자 포함, 보수적으로 본다). ignore 출처의 import는 빼고 본다 */
const declared = (
  j: JSCodeshift,
  root: Collection,
  name: string,
  ignore: string | undefined,
): boolean =>
  root.find(j.Identifier, { name }).some((p) => {
    const parent = p.parent.node as AnyNode;
    if (ignore && parent.type === "ImportSpecifier") {
      const decl = p.parent.parent.node as AnyNode;
      if ((decl.source as AnyNode).value === ignore) return false;
    }
    const field = DECLARES[parent.type];
    if (field) return parent[field] === p.node;
    const fn = parent as { params?: unknown[] };
    return /Function/.test(parent.type) && !!fn.params?.includes(p.node);
  });

/**
 * v2 name을 쓸 로컬 이름을 정하고 import를 보장한다.
 * - 이미 v2 name을 import했으면 그 이름
 * - 아니면 name, 그 이름이 다른 선언과 겹치면 alias
 * - 기존 v2 출처 import 문이 있으면 거기에 합친다
 * v1Remains: v1 참조가 남는가. 남지 않으면 v1 import는 곧 지워지므로 겹침으로 보지 않는다
 */
export const ensureImport = (
  j: JSCodeshift,
  root: Collection,
  spec: ImportSpec,
  v1Remains: boolean,
): string => {
  const { name, alias } = spec;
  const v2Imports = root
    .find(j.ImportDeclaration, { source: { value: spec.v2Source } })
    .filter((p) => p.node.importKind !== "type");
  const existing = v2Imports
    .find(j.ImportSpecifier, { imported: { name } })
    .nodes()[0];
  if (existing) return (existing.local?.name ?? name) as string;

  const local = declared(j, root, name, v1Remains ? undefined : spec.v1Source)
    ? alias
    : name;
  const specifier = j.importSpecifier(
    j.identifier(name),
    local === name ? null : j.identifier(local),
  );
  const target = v2Imports.paths()[0];
  if (target) {
    target.node.specifiers = [...(target.node.specifiers ?? []), specifier];
    return local;
  }
  const decl = j.importDeclaration([specifier], j.stringLiteral(spec.v2Source));
  const imports = root.find(j.ImportDeclaration).paths();
  const last =
    imports.filter((p) => p.node.source.value === spec.after).at(-1) ??
    imports.at(-1);
  if (last) last.insertAfter(decl);
  else root.get().node.program.body.unshift(decl);
  return local;
};

type Commented = { comments?: { leading?: boolean }[] | null };

/**
 * 파일의 첫 문장을 지울 때 그 위쪽 주석(라이선스, eslint-disable, @ts-nocheck)은 파일 머리 주석이므로
 * 다음 문장으로 옮긴다. 다음 문장이 없으면 Program에 붙인다.
 * 첫 문장이 아닌 import의 위쪽 주석은 그 import 설명이거나 그 줄을 위한 eslint-disable-next-line일
 * 가능성이 커서 import와 같이 지운다.
 */
const keepHeaderComments = (
  j: JSCodeshift,
  root: Collection,
  node: Commented,
): void => {
  const program = root.find(j.Program).nodes()[0] as
    | (Commented & { body: Commented[] })
    | undefined;
  if (!program || program.body[0] !== node) return;
  const leading = (node.comments ?? []).filter((c) => c.leading);
  if (leading.length === 0) return;
  const next = program.body[1];
  const target = next ?? program;
  target.comments = [...leading, ...(target.comments ?? [])];
};

export const ensureV2Colors = (
  j: JSCodeshift,
  root: Collection,
  v1Remains: boolean,
): string => ensureImport(j, root, COLORS, v1Remains);

/**
 * source의 name 지정자를 지우고, 남는 지정자가 없으면 import 문을 지운다.
 * 참조 수를 세지 않는다: v2 이름도 같을 수 있어 바꾼 참조와 v1 참조를 이름으로 구분할 수 없다.
 * 부르는 쪽이 "바꾸지 못한 v1 참조가 없다"는 것을 판정 결과로 확인한 뒤에만 부른다
 */
export const removeImport = (
  j: JSCodeshift,
  root: Collection,
  source: string,
  name: string,
): void => {
  root
    .find(j.ImportDeclaration, { source: { value: source } })
    .forEach((decl) => {
      const specifiers = (decl.node.specifiers ?? []).filter(
        (s) => !(s.type === "ImportSpecifier" && s.imported.name === name),
      );
      if (specifiers.length === 0) {
        keepHeaderComments(j, root, decl.node as Commented);
        decl.prune();
      } else {
        decl.node.specifiers = specifiers;
      }
    });
};

export const removeV1Colors = (j: JSCodeshift, root: Collection): void =>
  removeImport(j, root, V1_SOURCE, "colors");

/** 새로 만드는 import 문의 따옴표를 파일의 첫 import에 맞춘다 */
export const quoteOf = (
  j: JSCodeshift,
  root: Collection,
): "single" | "double" => {
  const first = root.find(j.ImportDeclaration).nodes()[0];
  const raw = (first?.source as { extra?: { raw?: string } } | undefined)?.extra
    ?.raw;
  return raw?.startsWith("'") ? "single" : "double";
};

/**
 * 출력. recast는 새로 넣은 import 문 앞에 빈 줄을 넣는다. 그 빈 줄만 지워 앞 import에 붙인다
 * (제품의 import 정렬 lint가 import 사이 빈 줄을 막는 경우가 있다)
 */
export const print = (
  j: JSCodeshift,
  root: Collection,
  quote = quoteOf(j, root),
): string =>
  root
    .toSource({ quote })
    .replace(
      /;\n\n(import \{[^}\n]*\} from ['"]@sopt-mds\/(?:design-tokens|icons|ui)['"];\n)/,
      ";\n$1",
    );
