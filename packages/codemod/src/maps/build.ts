// v1 스냅샷과 @sopt-mds/design-tokens(workspace 소스)를 값으로 비교해 token-map.json을 만든다.
// 생성과 검사는 test/maps.test.ts 한 곳에서 한다. 갱신: pnpm --filter @sopt-mds/codemod maps:update
// CLI 번들에는 들어가지 않는다(cli.ts가 import하지 않음).
import { execFileSync } from "node:child_process";
import { colors } from "@sopt-mds/design-tokens";
import v1Colors from "./v1/colors@3.0.3.json";

export const USAGES = ["fg", "bg", "stroke"] as const;
export type Usage = (typeof USAGES)[number];
export type MapClass =
  | "same-one"
  | "same-many"
  | "no-same-value"
  | "no-counterpart";

const hex2 = (n: number) => n.toString(16).padStart(2, "0").toUpperCase();

/** 불투명이면 대문자 6자리 hex, 아니면 공백 없는 rgba(r,g,b,a) */
export const normalizeColor = (input: string): string => {
  const s = input.trim().toLowerCase();
  let rgba: number[] | undefined;
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
    rgba = (full.match(/../g) ?? []).map((h) => Number.parseInt(h, 16));
    if (rgba.length === 4)
      rgba[3] = Math.round(((rgba[3] ?? 255) / 255) * 1000) / 1000;
  }
  const fn = s.match(/^rgba?\(([^)]*)\)$/)?.[1];
  if (fn)
    rgba = fn
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
  if (!rgba || rgba.length < 3 || rgba.length > 4 || rgba.some(Number.isNaN)) {
    throw new Error(`색 값을 읽지 못함: ${input}`);
  }
  const [r = 0, g = 0, b = 0, a = 1] = rgba;
  return a === 1
    ? `#${hex2(r)}${hex2(g)}${hex2(b)}`
    : `rgba(${r},${g},${b},${a})`;
};

/** 토큰 이름 끝의 상태 접미사. 없으면 default */
export const stateOf = (key: string): string =>
  key.match(/(Hover|Pressed|Disabled|Focused)$/)?.[1]?.toLowerCase() ??
  "default";

type V2Color = { token: string; usage: Usage; state: string; value: string };

const v2ColorList = (): V2Color[] =>
  USAGES.flatMap((usage) =>
    Object.entries(colors[usage]).flatMap(([group, tokens]) =>
      Object.entries(tokens as Record<string, string>).map(([key, value]) => ({
        token: `${usage}.${group}.${key}`,
        usage,
        state: stateOf(key),
        value: normalizeColor(value),
      })),
    ),
  );

const byValue = (entries: [string, string][]) => {
  const out = new Map<string, string[]>();
  for (const [name, value] of entries) {
    out.set(value, [...(out.get(value) ?? []), name]);
  }
  return out;
};

const classify = (candidates: number, inBase: boolean): MapClass =>
  candidates === 1
    ? "same-one"
    : candidates > 1
      ? "same-many"
      : inBase
        ? "no-same-value"
        : "no-counterpart";

const buildColorMap = () => {
  const v2 = v2ColorList();
  const base = byValue(
    Object.entries(colors.base).map(([name, value]) => [
      name,
      normalizeColor(value),
    ]),
  );
  const v1Values = Object.entries(v1Colors.tokens).map(
    ([name, value]) => [name, normalizeColor(value)] as [string, string],
  );
  const v1 = Object.fromEntries(
    v1Values.map(([name, value]) => {
      const candidates = v2
        .filter((t) => t.value === value)
        .map((t) => t.token);
      const baseNames = base.get(value);
      return [
        name,
        {
          value,
          class: classify(candidates.length, !!baseNames),
          candidates,
          ...(candidates.length === 0 && baseNames ? { base: baseNames } : {}),
        },
      ];
    }),
  );
  const v1Aliases = [...byValue(v1Values)]
    .filter(([, names]) => names.length > 1)
    .map(([value, names]) => ({ value, names }));
  return { v2, v1, v1Aliases };
};

export const buildTokenMap = () => ({
  sources: {
    v1: [v1Colors].map(({ source }) => `${source.package}@${source.version}`),
    v2: "@sopt-mds/design-tokens (workspace src)",
  },
  color: buildColorMap(),
});

export type TokenMap = ReturnType<typeof buildTokenMap>;

/** 레포 formatter(biome)와 같은 모양의 문자열로 만든다. 직접 포맷을 흉내 내지 않는다. */
export const formatWithBiome = (text: string, filePath: string): string =>
  execFileSync(
    "pnpm",
    ["exec", "biome", "format", `--stdin-file-path=${filePath}`],
    {
      input: text,
      encoding: "utf8",
    },
  );

export const renderTokenMap = () =>
  formatWithBiome(
    `${JSON.stringify(buildTokenMap(), null, 2)}\n`,
    "token-map.json",
  );
