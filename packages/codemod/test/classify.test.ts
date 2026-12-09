import { describe, expect, it } from "vitest";
import { classify, judge } from "../src/core/classify.ts";
import { STATES } from "../src/core/site.ts";
import { USAGES } from "../src/maps/build.ts";
import decisionsJson from "../src/maps/decisions.json";
import tokenMap from "../src/maps/token-map.json";

const v1 = tokenMap.color.v1 as Record<string, { value: string }>;
const v2 = new Map(tokenMap.color.v2.map((t) => [t.token, t]));
const decisions = new Map(decisionsJson.color.map((d) => [d.id, d]));

describe("classify 판정 순서", () => {
  it.each([
    // 값·용도·상태가 맞는 후보 1개 → auto
    ["gray10", "fg", "default", undefined, "auto", "fg.neutral.bold"],
    ["gray100", "bg", "hover", undefined, "auto", "bg.neutral.inverseHover"],
    [
      "gray600",
      "stroke",
      "default",
      undefined,
      "auto",
      "stroke.neutral.default",
    ],
    // 값은 같지만 상태가 틀린 후보(ghostDisabled)는 auto가 아니다
    ["gray700", "fg", "default", undefined, "undecided", undefined],
    ["gray200", "stroke", "default", undefined, "undecided", undefined],
    // 결정
    ["gray400", "fg", "default", undefined, "decided", "fg.neutral.subtle"],
    ["success", "fg", "default", undefined, "decided", "fg.secondary.default"],
    ["white", "fg", "default", undefined, "decided", "fg.neutral.bold"],
    // 결정은 기본 상태에서만
    ["gray400", "fg", "hover", undefined, "undecided", undefined],
    // 같은 값 후보가 여럿
    ["blue400", "fg", "default", undefined, "undecided", undefined],
    ["gray800", "bg", "hover", undefined, "undecided", undefined],
  ] as const)("%s %s %s %s → %s %s", (name, usage, state, context, status, to) => {
    const r = classify({ v1: name, usage, state, context });
    expect(r.status).toBe(status);
    expect("v2" in r ? r.v2 : undefined).toBe(to);
  });

  it("undecided 이유", () => {
    const reason = (name: string, usage: "fg" | "bg") => {
      const r = classify({ v1: name, usage, state: "default" });
      return r.status === "undecided" ? r.reason : r.status;
    };
    expect(reason("blue400", "fg")).toBe("many-candidates");
    expect(reason("gray30", "fg")).toBe("no-candidate");
    expect(reason("redAlpha100", "bg")).toBe("no-counterpart");
  });

  it("v1에 없는 이름은 manual", () => {
    expect(classify({ v1: "gray08", usage: "fg", state: "default" })).toEqual({
      status: "manual",
      reason: "unknown-token",
    });
  });

  it("judge는 manual 사용처와 용도 없는 사용처를 판정하지 않는다", () => {
    expect(judge({ line: 1, v1: "gray10", manual: "dynamic" }).status).toBe(
      "manual",
    );
    expect(judge({ line: 1, v1: "gray10" })).toMatchObject({
      status: "manual",
      reason: "unknown-property",
    });
  });
});

const all = Object.keys(v1).flatMap((name) =>
  USAGES.flatMap((usage) =>
    STATES.flatMap((state) =>
      [undefined, "gradient" as const].map((context) => ({
        q: { v1: name, usage, state, context },
        r: classify({ v1: name, usage, state, context }),
      })),
    ),
  ),
);

describe("값 보존 (모든 v1 × 용도 × 상태 × 문맥)", () => {
  it("auto는 v1 값과 v2 값이 같다", () => {
    const bad = all.filter(
      ({ q, r }) =>
        r.status === "auto" && v2.get(r.v2)?.value !== v1[q.v1]?.value,
    );
    expect(bad).toEqual([]);
  });

  it("decided는 결정의 value(same/changed)가 실제 값 비교와 같다", () => {
    const bad = all.filter(({ q, r }) => {
      if (r.status !== "decided") return false;
      const same = v2.get(r.v2)?.value === v1[q.v1]?.value;
      return (
        decisions.get(r.decisionId)?.value !== r.value ||
        r.value !== (same ? "same" : "changed")
      );
    });
    expect(bad).toEqual([]);
  });

  it("v2 토큰의 용도와 상태가 질문과 같다", () => {
    const bad = all.filter(({ q, r }) => {
      if (r.status !== "auto" && r.status !== "decided") return false;
      const t = v2.get(r.v2);
      return (
        t?.usage !== q.usage || (r.status === "auto" && t.state !== q.state)
      );
    });
    expect(bad).toEqual([]);
  });
});

// 도달하지 않는 결정(auto가 같은 자리를 먼저 잡는 결정)이 생기면 실패한다
it("모든 token 결정이 판정 표에 decisionId로 한 번 이상 나온다", () => {
  const reached = new Set(
    all.flatMap(({ r }) => (r.status === "decided" ? [r.decisionId] : [])),
  );
  const unreached = decisionsJson.color
    .filter((d) => d.kind === "token" && !reached.has(d.id))
    .map((d) => d.id);
  expect(unreached).toEqual([]);
});

// 소스를 바꾸는 판정(auto, decided) 전체. 바뀌면 리뷰에서 diff로 보인다
it("판정 표", async () => {
  const rows = all
    .filter(({ r }) => r.status === "auto" || r.status === "decided")
    .map(({ q, r }) =>
      [
        q.v1,
        q.usage,
        q.state,
        q.context ?? "-",
        r.status,
        "v2" in r ? r.v2 : "",
        r.status === "decided" ? `${r.decisionId} ${r.value}` : "",
      ]
        .join(" ")
        .trim(),
    );
  await expect(`${rows.join("\n")}\n`).toMatchFileSnapshot(
    "__snapshots__/classify-table.txt",
  );
});
