// v1 토큰·컴포넌트 패키지를 npm에서 받아 src/maps/v1/*.json 스냅샷을 만든다.
// 패키지 코드는 실행하지 않고 dist 파일(토큰은 index.mjs, 컴포넌트는 index.d.ts)을 정적으로 읽는다. 받은 tarball은 npm integrity로 검증한다.
// 사용: pnpm --filter @sopt-mds/codemod v1:snapshot  (네트워크 필요, 테스트에서는 돌지 않음)
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";

const OUT = resolve(import.meta.dirname, "../src/maps/v1");
mkdirSync(OUT, { recursive: true });
const COMMAND = "pnpm --filter @sopt-mds/codemod v1:snapshot";

const fetchDist = async (
  name: string,
  version: string,
  file = "dist/index.mjs",
) => {
  const meta = (await (
    await fetch(`https://registry.npmjs.org/${name}/${version}`)
  ).json()) as { dist: { tarball: string; integrity: string } };
  const tgz = Buffer.from(await (await fetch(meta.dist.tarball)).arrayBuffer());
  const integrity = `sha512-${createHash("sha512").update(tgz).digest("base64")}`;
  if (integrity !== meta.dist.integrity) {
    throw new Error(`${name}@${version} integrity 불일치`);
  }
  const code = execFileSync("tar", ["-xzO", `package/${file}`], {
    input: tgz,
    encoding: "utf8",
  });
  return {
    source: {
      package: name,
      version,
      integrity,
      file,
      command: COMMAND,
    },
    code,
  };
};

/** `var <name> = { ... };` 블록을 잘라낸다. 키 줄 수를 함께 돌려 파싱 누락을 잡는다. */
const block = (code: string, name: string) => {
  const match = code.match(
    new RegExp(`var ${name} = \\{\\n([\\s\\S]*?)\\n\\};`),
  );
  if (!match?.[1]) throw new Error(`${name} 블록을 찾지 못함`);
  const body = match[1];
  return { body, keyLines: body.match(/^ {2}\w+:/gm)?.length ?? 0 };
};

const parse = <T>(
  code: string,
  name: string,
  re: RegExp,
  toValue: (m: RegExpExecArray) => T,
) => {
  const { body, keyLines } = block(code, name);
  const tokens: Record<string, T> = {};
  for (const m of body.matchAll(re))
    tokens[m[1] as string] = toValue(m as RegExpExecArray);
  if (Object.keys(tokens).length !== keyLines) {
    throw new Error(
      `${name}: 키 ${keyLines}줄 중 ${Object.keys(tokens).length}개만 읽음`,
    );
  }
  return tokens;
};

const write = (file: string, data: unknown) =>
  writeFileSync(resolve(OUT, file), `${JSON.stringify(data, null, 2)}\n`);

const colors = await fetchDist("@sopt-makers/colors", "3.0.3");
write("colors@3.0.3.json", {
  source: { ...colors.source, export: "colors" },
  tokens: parse(colors.code, "colors", /^ {2}(\w+): "([^"]+)"/gm, (m) => m[2]),
});

const fonts1 = await fetchDist("@sopt-makers/fonts", "1.0.0");
write("fonts@1.0.0.json", {
  source: { ...fonts1.source, export: "fonts" },
  tokens: parse(
    fonts1.code,
    "fonts",
    /^ {2}(\w+): `\s*font-weight: (\S+);\s*font-size: (\S+);\s*line-height: (\S+);\s*letter-spacing: (\S+);\s*`/gm,
    (m) => ({
      fontWeight: m[2],
      fontSize: m[3],
      lineHeight: m[4],
      letterSpacing: m[5],
    }),
  ),
});

// 2.0.0, 2.0.1, 2.0.2의 dist/index.mjs는 같다. 다르면 멈춘다.
const fonts2 = await fetchDist("@sopt-makers/fonts", "2.0.2");
for (const version of ["2.0.0", "2.0.1"]) {
  if ((await fetchDist("@sopt-makers/fonts", version)).code !== fonts2.code) {
    throw new Error(`fonts ${version}의 dist가 2.0.2와 다름`);
  }
}
const n = "(-?[\\d.]+)";
write("fonts@2.0.2.json", {
  source: {
    ...fonts2.source,
    export: "fontsObject",
    identicalTo: ["2.0.0", "2.0.1"],
    note: "fontsString은 fontStr(fontObj(...)) 구조라 '13pxpx', '-1.5%%' 같은 잘못된 CSS를 낸다. 값의 기준은 fontsObject다",
  },
  // fontObj가 만드는 값과 같은 문자열로 저장한다
  tokens: parse(
    fonts2.code,
    "fontsObject",
    new RegExp(
      `^ {2}(\\w+): fontObj\\(\\{ fontWeight: ${n}, fontSize: ${n}, lineHeight: ${n}, letterSpacing: ${n} \\}\\)`,
      "gm",
    ),
    (m) => ({
      fontWeight: m[2],
      fontSize: `${m[3]}px`,
      lineHeight: `${m[4]}px`,
      letterSpacing: `${m[5]}%`,
    }),
  ),
});

type UiExport = {
  kind: "component" | "hook" | "other";
  /** 직접 선언한 prop → 문자열 리터럴 값(없으면 []) */
  props?: Record<string, string[]>;
  /** Dialog.Title 같은 compound 멤버 */
  members?: string[];
};

/**
 * d.ts 하나만 타입 검사기로 읽어 export마다 컴포넌트가 직접 선언한 prop과 문자열 리터럴 값을 뽑는다.
 * react 타입은 풀지 않으므로 ButtonHTMLAttributes 같은 HTML 속성은 빠진다.
 */
const uiExports = (code: string): Record<string, UiExport> => {
  const FILE = "/v1.d.ts";
  const host = ts.createCompilerHost({});
  const program = ts.createProgram(
    [FILE],
    { noLib: true, noResolve: true, strict: true, types: [] },
    {
      ...host,
      fileExists: (f) => f === FILE,
      readFile: (f) => (f === FILE ? code : undefined),
      getSourceFile: (f, v) =>
        f === FILE ? ts.createSourceFile(f, code, v) : undefined,
    },
  );
  const checker = program.getTypeChecker();
  const sf = program.getSourceFile(FILE);
  const mod = sf && checker.getSymbolAtLocation(sf);
  if (!mod) throw new Error("d.ts 모듈을 읽지 못함");

  const valuesOf = (prop: ts.Symbol) => {
    const type = checker.getTypeOfSymbol(prop);
    const parts = type.isUnion() ? type.types : [type];
    return parts
      .filter((t) => t.isStringLiteral())
      .map((t) => (t as ts.StringLiteralType).value)
      .sort();
  };

  /** 타입 노드 안의 로컬 타입 참조(react.X 제외)에서 prop을 모은다 */
  const propsOf = (node: ts.TypeNode | undefined) => {
    const props: Record<string, string[]> = {};
    const visit = (n: ts.Node) => {
      if (ts.isTypeReferenceNode(n) && ts.isIdentifier(n.typeName)) {
        const type = checker.getTypeFromTypeNode(n);
        for (const t of type.isUnion() ? type.types : [type]) {
          for (const p of checker.getPropertiesOfType(t)) {
            // ChipProps의 `RightIcon?: never`처럼 막아 둔 prop은 뺀다
            const own = checker.getTypeOfSymbol(p);
            if (own.flags & ts.TypeFlags.Never) continue;
            const nonNull = checker.getNonNullableType(own);
            if (nonNull.flags & ts.TypeFlags.Never) continue;
            props[p.name] = [
              ...new Set([...(props[p.name] ?? []), ...valuesOf(p)]),
            ].sort();
          }
        }
        // PropsWithChildren<ContentProps>처럼 풀지 못한 react 타입이면 타입 인자 안쪽을 본다
        if (!(type.flags & ts.TypeFlags.Any)) return;
      }
      ts.forEachChild(n, visit);
    };
    if (node) visit(node);
    return props;
  };

  const firstParam = (decl: ts.Declaration | undefined) =>
    decl && ts.isFunctionDeclaration(decl)
      ? decl.parameters[0]?.type
      : undefined;

  const describe = (name: string, symbol: ts.Symbol): UiExport => {
    if (name.startsWith("use")) return { kind: "hook" };
    const decl = symbol.declarations?.[0];
    if (decl && ts.isFunctionDeclaration(decl)) {
      return { kind: "component", props: propsOf(firstParam(decl)) };
    }
    const type = decl && ts.isVariableDeclaration(decl) ? decl.type : undefined;
    if (!type) return { kind: "other" };
    // react.ForwardRefExoticComponent<Props & react.RefAttributes<...>>
    if (
      ts.isTypeReferenceNode(type) &&
      ts.isQualifiedName(type.typeName) &&
      type.typeName.right.text === "ForwardRefExoticComponent"
    ) {
      return { kind: "component", props: propsOf(type.typeArguments?.[0]) };
    }
    // typeof DialogContainer & { Title: typeof DialogTitle } 또는 { Root: typeof SelectRoot }
    const parts: ts.TypeNode[] = ts.isIntersectionTypeNode(type)
      ? [...type.types]
      : [type];
    const members = parts
      .filter((p): p is ts.TypeLiteralNode => ts.isTypeLiteralNode(p))
      .flatMap((l) =>
        l.members.flatMap((m) =>
          // displayName은 하위 컴포넌트가 아니다
          m.name && ts.isIdentifier(m.name) && m.name.text !== "displayName"
            ? [m.name.text]
            : [],
        ),
      );
    const base = parts.find((p): p is ts.TypeQueryNode =>
      ts.isTypeQueryNode(p),
    );
    const baseSymbol = base && checker.getSymbolAtLocation(base.exprName);
    const props = baseSymbol
      ? propsOf(firstParam(baseSymbol.declarations?.[0]))
      : undefined;
    // { (props): JSX.Element; displayName: string } 처럼 호출 시그니처만 있는 객체도 컴포넌트다
    const callable = parts.some(
      (p) =>
        ts.isTypeLiteralNode(p) &&
        p.members.some(ts.isCallSignatureDeclaration),
    );
    if (members.length === 0 && !props && !callable) return { kind: "other" };
    return {
      kind: "component",
      ...(props ? { props } : {}),
      ...(members.length ? { members } : {}),
    };
  };

  return Object.fromEntries(
    checker
      .getExportsOfModule(mod)
      .map((s) => {
        const target =
          s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s;
        return [s.name, target] as const;
      })
      // 타입만 있는 export(TagProps 등)는 뺀다
      .filter(([, t]) => t.flags & ts.SymbolFlags.Value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, t]) => [name, describe(name, t)]),
  );
};

// 제품이 쓰는 버전: crew ^2.10.2(lockfile에서 2.11.0), playground 2.8.9. 이전 버전의 export는 모두 2.11.0에 같은 모양으로 있어야 한다
const ui = await fetchDist("@sopt-makers/ui", "2.11.0", "dist/index.d.ts");
const uiTokens = uiExports(ui.code);
for (const version of ["2.10.2", "2.8.9"]) {
  const other = uiExports(
    (await fetchDist("@sopt-makers/ui", version, "dist/index.d.ts")).code,
  );
  for (const [name, value] of Object.entries(other)) {
    if (JSON.stringify(value) !== JSON.stringify(uiTokens[name])) {
      throw new Error(`ui ${version}의 ${name}이 2.11.0과 다름`);
    }
  }
}
write("ui@2.11.0.json", {
  source: {
    ...ui.source,
    supersetOf: ["2.10.2", "2.8.9"],
    note: "crew의 ^2.10.2는 lockfile에서 2.11.0으로 풀린다. 이전 버전의 export·prop은 모두 같은 모양으로 들어 있다. HTML 속성은 react 타입을 풀지 않아 빠져 있다",
  },
  exports: uiTokens,
});

// 레포 formatter(biome)와 같은 모양으로 맞춘다
execFileSync("pnpm", ["exec", "biome", "format", "--write", OUT], {
  stdio: "inherit",
});
