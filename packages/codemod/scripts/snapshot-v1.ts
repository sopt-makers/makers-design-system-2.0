// v1 토큰 패키지를 npm에서 받아 src/maps/v1/*.json 스냅샷을 만든다.
// 패키지 코드는 실행하지 않고 dist/index.mjs를 정적으로 읽는다. 받은 tarball은 npm integrity로 검증한다.
// 사용: pnpm --filter @sopt-mds/codemod v1:snapshot  (네트워크 필요, 테스트에서는 돌지 않음)
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const OUT = resolve(import.meta.dirname, "../src/maps/v1");
mkdirSync(OUT, { recursive: true });
const COMMAND = "pnpm --filter @sopt-mds/codemod v1:snapshot";

const fetchDist = async (name: string, version: string) => {
  const meta = (await (
    await fetch(`https://registry.npmjs.org/${name}/${version}`)
  ).json()) as { dist: { tarball: string; integrity: string } };
  const tgz = Buffer.from(await (await fetch(meta.dist.tarball)).arrayBuffer());
  const integrity = `sha512-${createHash("sha512").update(tgz).digest("base64")}`;
  if (integrity !== meta.dist.integrity) {
    throw new Error(`${name}@${version} integrity 불일치`);
  }
  const code = execFileSync("tar", ["-xzO", "package/dist/index.mjs"], {
    input: tgz,
    encoding: "utf8",
  });
  return {
    source: {
      package: name,
      version,
      integrity,
      file: "dist/index.mjs",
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
    note: "fontsString은 fontStr(fontObj(...)) 구조라 '13pxpx', '-1.5%%'를 낸다. 제품 사용 0건이라 fontsObject를 기준으로 한다 [측정]",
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

// 레포 formatter(biome)와 같은 모양으로 맞춘다
execFileSync("pnpm", ["exec", "biome", "format", "--write", OUT], {
  stdio: "inherit",
});
