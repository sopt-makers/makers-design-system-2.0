// v1 스냅샷과 @sopt-mds/design-tokens(workspace 소스)를 값으로 비교해 token-map.json을 만든다.
// 생성과 검사는 test/maps.test.ts 한 곳에서 한다. 갱신: pnpm --filter @sopt-mds/codemod maps:update
// CLI 번들에는 들어가지 않는다(cli.ts가 import하지 않음).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  colors,
  semanticTypography,
  typography,
} from "@sopt-mds/design-tokens";
import { TYPO_ATTRS } from "./decisions.schema.ts";
import v1Colors from "./v1/colors@3.0.3.json";
import v1Fonts1 from "./v1/fonts@1.0.0.json";
import v1Fonts2 from "./v1/fonts@2.0.2.json";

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

export type TypoAttr = (typeof TYPO_ATTRS)[number];
export type TypoValues = Record<TypoAttr, number>;

/** 굵기는 숫자, 크기와 행간은 px 숫자, 자간은 em 숫자(% ÷ 100). 그 밖의 단위는 던진다 */
export const normalizeTypoValue = (
  attr: TypoAttr,
  input: string | number,
): number => {
  const s = String(input).trim();
  const m = s.match(/^(-?\d+(?:\.\d+)?)(px|em|%)?$/);
  const unit = m?.[2];
  const n = Number(m?.[1]);
  const ok =
    m &&
    (attr === "fontWeight"
      ? unit === undefined
      : attr === "letterSpacing"
        ? unit === "em" || unit === "%"
        : unit === "px");
  if (!ok) throw new Error(`${attr} 값을 읽지 못함: ${input}`);
  return unit === "%" ? Math.round((n / 100) * 10000) / 10000 : n;
};

const normalizeTypo = (style: Record<TypoAttr, string | number>): TypoValues =>
  Object.fromEntries(
    TYPO_ATTRS.map((attr) => [attr, normalizeTypoValue(attr, style[attr])]),
  ) as TypoValues;

export const sameTypo = (a: TypoValues, b: TypoValues) =>
  TYPO_ATTRS.every((attr) => a[attr] === b[attr]);

const buildTypographyMap = () => {
  const v2 = Object.entries(semanticTypography).map(([token, style]) => ({
    token,
    ...normalizeTypo(style),
  }));
  const scales: Record<TypoAttr, Set<number>> = {
    fontWeight: new Set(Object.values(typography.weight)),
    fontSize: new Set(
      Object.values(typography.size).map((v) =>
        normalizeTypoValue("fontSize", v),
      ),
    ),
    lineHeight: new Set(
      Object.values(typography.lineHeight).map((v) =>
        normalizeTypoValue("lineHeight", v),
      ),
    ),
    letterSpacing: new Set(
      Object.values(typography.letterSpacing).map((v) =>
        normalizeTypoValue("letterSpacing", v),
      ),
    ),
  };
  const fromSnapshot = (snapshot: {
    tokens: Record<string, Record<TypoAttr, string>>;
  }) =>
    Object.fromEntries(
      Object.entries(snapshot.tokens).map(([key, style]) => {
        const values = normalizeTypo(style);
        const candidates = v2
          .filter((t) => sameTypo(t, values))
          .map((t) => t.token);
        const notInScale = TYPO_ATTRS.filter((a) => !scales[a].has(values[a]));
        // 키 이름의 크기(예: LABEL_1_18_SB의 18)가 실제 값과 다르면 남긴다
        const named = Number(key.match(/_(\d+)_[A-Z]+$/)?.[1]);
        return [
          key,
          {
            ...values,
            class: classify(candidates.length, notInScale.length === 0),
            candidates,
            ...(candidates.length === 0 && notInScale.length > 0
              ? { notInScale }
              : {}),
            ...(!Number.isNaN(named) && named !== values.fontSize
              ? {
                  note: `이름은 ${named}px, 패키지 값은 ${values.fontSize}px. 맵은 실제 렌더 값을 쓴다`,
                }
              : {}),
          },
        ];
      }),
    );
  return {
    v2,
    v1: {
      [`fonts@${v1Fonts1.source.version}`]: fromSnapshot(v1Fonts1),
      [`fonts@${v1Fonts2.source.version}`]: fromSnapshot(v1Fonts2),
    },
  };
};

/** 아이콘은 이름으로만 짝지어 v2 이름만 있으면 된다. packages/icons가 export하는 목록이다 */
const buildIconMap = () => ({
  v2: [
    ...readFileSync(
      resolve(import.meta.dirname, "../../../icons/src/index.ts"),
      "utf8",
    ).matchAll(/default as (Icon\w+) \}/g),
  ].map((m) => m[1] as string),
});

export const buildTokenMap = () => ({
  sources: {
    v1: [v1Colors, v1Fonts1, v1Fonts2].map(
      ({ source }) => `${source.package}@${source.version}`,
    ),
    v2: "@sopt-mds/design-tokens, @sopt-mds/icons (workspace src)",
  },
  color: buildColorMap(),
  typography: buildTypographyMap(),
  icon: buildIconMap(),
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
