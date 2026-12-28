import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { typography } from "@sopt-mds/design-tokens";
import { describe, expect, it } from "vitest";
import {
  buildTokenMap,
  normalizeColor,
  normalizeTypoValue,
  renderTokenMap,
  stateOf,
} from "../src/maps/build.ts";
import { classify, classifyTypography } from "../src/core/classify.ts";
import decisionsJson from "../src/maps/decisions.json";
import { decisionsSchema } from "../src/maps/decisions.schema.ts";

describe("normalizeColor", () => {
  it.each([
    ["#fcfcfc", "#FCFCFC"],
    ["#FFF", "#FFFFFF"],
    ["rgba(15, 16, 18, 0.8)", "rgba(15,16,18,0.8)"],
    ["rgba(15,16,18,1)", "#0F1012"],
    ["rgb(255 255 255)", "#FFFFFF"],
    ["#0F101280", "rgba(15,16,18,0.502)"],
  ])("%s → %s", (input, output) => {
    expect(normalizeColor(input)).toBe(output);
  });

  it("읽지 못하는 값은 던진다", () => {
    expect(() => normalizeColor("red")).toThrow();
  });
});

describe("stateOf", () => {
  it.each([
    ["inverseHover", "hover"],
    ["ghost", "default"],
  ])("%s → %s", (key, state) => {
    expect(stateOf(key)).toBe(state);
  });

  // v2에 새 상태 이름이 생기면 바로 실패한다
  it("v2 semantic 색 토큰의 상태가 모두 알려진 상태다", () => {
    const { v2 } = buildTokenMap().color;
    expect(v2).toHaveLength(66);
    const known = ["default", "hover", "pressed", "disabled", "focused"];
    expect(v2.filter((t) => !known.includes(t.state))).toEqual([]);
    expect(
      v2.filter(
        (t) =>
          t.state === "default" &&
          /(Hover|Pressed|Disabled|Focused|Active|Selected)/.test(t.token),
      ),
    ).toEqual([]);
  });
});

// 다시 생성한 결과가 커밋된 파일과 같아야 한다. 갱신: pnpm --filter @sopt-mds/codemod maps:update
describe("생성 파일", () => {
  it("token-map.json", async () => {
    await expect(renderTokenMap()).toMatchFileSnapshot(
      "../src/maps/token-map.json",
    );
  });
});

// v1 colors 안에서 값이 같은 이름 묶음(별칭). 묶음이 바뀌면 실패한다.
const EXPECTED_ALIASES = [
  ["blue400", "success"],
  ["green400", "information"],
  ["orange400", "secondary"],
  ["red400", "error"],
  ["yellow400", "attention"],
  ["background", "gray950"],
  ["backgroundDimmed", "grayAlpha800"],
];

it("값으로 묶은 v1 별칭 그룹이 알려진 7개와 같다", () => {
  const sorted = (groups: string[][]) =>
    groups
      .map((g) => [...g].sort())
      .sort((a, b) => a.join().localeCompare(b.join()));
  expect(sorted(buildTokenMap().color.v1Aliases.map((a) => a.names))).toEqual(
    sorted(EXPECTED_ALIASES),
  );
});

describe("글자 판정", () => {
  it("fonts@1과 fonts@2의 키 이름이 겹치지 않는다", () => {
    const [a = {}, b = {}] = Object.values(buildTokenMap().typography.v1);
    expect(Object.keys(a).filter((key) => key in b)).toEqual([]);
  });

  it.each(["toString", "NOPE"])("v1에 없는 이름 %s는 manual이다", (name) => {
    expect(classifyTypography(name).status).toBe("manual");
  });
});

describe("normalizeTypoValue", () => {
  it.each([
    ["fontWeight", "500", 500],
    ["fontWeight", 400, 400],
    ["fontSize", "13px", 13],
    ["lineHeight", "20px", 20],
    ["letterSpacing", "-1.5%", -0.015],
    ["letterSpacing", "-2%", -0.02],
    ["letterSpacing", "-0.015em", -0.015],
  ] as const)("%s %s → %s", (attr, input, output) => {
    expect(normalizeTypoValue(attr, input)).toBe(output);
  });

  it.each([
    ["fontSize", "1rem"],
    ["fontWeight", "bold"],
    ["letterSpacing", "-1px"],
  ] as const)("%s %s는 던진다", (attr, input) => {
    expect(() => normalizeTypoValue(attr, input)).toThrow();
  });
});

describe("decisions.json", () => {
  const map = buildTokenMap();
  const decisions = decisionsSchema.parse(decisionsJson);
  const v2Colors = new Map(map.color.v2.map((t) => [t.token, t]));
  const v1Colors = map.color.v1 as Record<string, { value: string }>;
  const v2Values = new Set(map.color.v2.map((t) => t.value));
  const label = (same: boolean) => (same ? "same" : "changed");

  // 결정은 auto가 없는 곳을 채운다. 문맥 없는 결정은 기본 상태에서 classify가 실제로 그 결정을 골라야 한다.
  // auto(값·용도·상태가 맞는 같은 값 후보 1개)가 먼저 잡으면 실패한다
  it("문맥 없는 token 결정이 auto와 겹치지 않는다", () => {
    for (const d of decisions.color) {
      if (d.kind !== "token" || d.when.context) continue;
      const r = classify({ v1: d.v1, usage: d.when.usage, state: "default" });
      expect(
        r.status === "decided" && r.decisionId,
        `auto와 겹치는 결정: ${d.id}. 이 결정이 정말 필요한지 확인하세요`,
      ).toBe(d.id);
    }
  });

  it.each(decisions.color.map((d) => [d.id, d] as const))("%s", (_, d) => {
    if (d.kind === "equivalence") {
      const from = normalizeColor(d.from);
      expect(Object.values(v1Colors).some((t) => t.value === from)).toBe(true);
      expect(v2Values.has(normalizeColor(d.to))).toBe(true);
      expect(d.value).toBe(label(from === normalizeColor(d.to)));
      return;
    }
    const v1 = v1Colors[d.v1];
    const v2 = v2Colors.get(d.v2);
    expect(v1, `v1 ${d.v1}`).toBeDefined();
    expect(v2, `v2 ${d.v2}`).toBeDefined();
    expect(v2?.usage).toBe(d.when.usage);
    expect(d.value).toBe(label(v1?.value === v2?.value));
  });

  it.each(decisions.typography.map((d) => [d.id, d] as const))("%s", (_, d) => {
    if (d.kind === "style") {
      // 짝지은 이름이 실제로 있고, 값이 같아 auto가 되는 스타일이 아니어야 한다
      expect(map.typography.v2.map((t) => t.token)).toContain(d.v2);
      for (const name of d.v1)
        expect(classifyTypography(name)).toMatchObject({ decisionId: d.id });
      expect(d.value).toBe("changed");
      return;
    }
    const v1Values = Object.values(map.typography.v1).flatMap((styles) =>
      Object.values(styles).map((s) => s[d.attribute]),
    );
    const scale = {
      fontWeight: typography.weight,
      fontSize: typography.size,
      lineHeight: typography.lineHeight,
      letterSpacing: typography.letterSpacing,
    }[d.attribute];
    const v2Values = Object.values(scale).map((v) =>
      normalizeTypoValue(d.attribute, v),
    );
    expect(v1Values).toContain(d.from);
    expect(v2Values).toContain(d.to);
    expect(d.value).toBe(label(d.from === d.to));
  });

  it("v2 아이콘 이름이 @sopt-mds/icons에서 export된다", () => {
    const index = readFileSync(
      resolve(import.meta.dirname, "../../icons/src/index.ts"),
      "utf8",
    );
    for (const d of decisions.icon) {
      if (d.kind === "rename") expect(index).toContain(`as ${d.v2} }`);
    }
  });

  it.each([
    [
      "알 수 없는 문맥",
      {
        color: [
          {
            ...decisionsJson.color[1],
            when: { usage: "fg", context: "hover" },
          },
        ],
      },
    ],
    [
      "같은 조건 중복",
      {
        color: [
          decisionsJson.color[1],
          { ...decisionsJson.color[1], id: "c-dup" },
        ],
      },
    ],
    [
      "정규화되지 않은 equivalence 값",
      { color: [{ ...decisionsJson.color[0], from: "#ffffff" }] },
    ],
    [
      "이어지는 속성 규칙",
      {
        typography: [
          decisionsJson.typography[1],
          { ...decisionsJson.typography[1], id: "t-dup", from: 14, to: 16 },
        ],
      },
    ],
    [
      "글자 스타일 결정 중복",
      {
        typography: [
          decisionsJson.typography[3],
          { ...decisionsJson.typography[3], id: "t-dup" },
        ],
      },
    ],
  ])("스키마가 %s를 막는다", (_, patch) => {
    expect(
      decisionsSchema.safeParse({ ...decisionsJson, ...patch }).success,
    ).toBe(false);
  });
});

// base 색 TS(맵의 기준)와 color.css가 어긋난 이름. design-tokens에서 고치면 빈 목록으로 바꾼다.
const KNOWN_BASE_MISMATCH = ["blue50", "green200"];

it("base 색 TS와 CSS의 불일치가 알려진 목록과 정확히 같다", async () => {
  const { colors } = await import("@sopt-mds/design-tokens");
  const css = readFileSync(
    resolve(import.meta.dirname, "../../design-tokens/src/color/color.css"),
    "utf8",
  );
  const cssBase = new Map(
    [...css.matchAll(/--color-base-(\w+):\s*([^;]+);/g)].map((m) => [
      m[1],
      normalizeColor(m[2] ?? ""),
    ]),
  );
  expect([...cssBase.keys()].sort()).toEqual(Object.keys(colors.base).sort());
  const mismatch = Object.entries(colors.base)
    .filter(([name, value]) => cssBase.get(name) !== normalizeColor(value))
    .map(([name]) => name);
  expect(mismatch).toEqual(KNOWN_BASE_MISMATCH);
});
