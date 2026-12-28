// 판정: (v1 토큰, 용도, 상태, 문맥) → status. 맵과 디자이너 결정만 본다(ADR 004).
// (1) 값·용도·상태가 맞는 같은 값 후보가 1개면 auto
// (2) 없으면 조건이 맞는 결정(token 결정은 기본 상태에서만, equivalence는 값을 바꿔 (1)을 다시 본다)
// (3) 둘 다 없으면 undecided
import decisionsJson from "../maps/decisions.json" with { type: "json" };
import { decisionsSchema, TYPO_ATTRS } from "../maps/decisions.schema.ts";
import tokenMap from "../maps/token-map.json" with { type: "json" };
import type { Context, Item, Site, State, Usage, Verdict } from "./site.ts";

type V2 = { token: string; usage: string; state: string; value: string };
type V1 = { value: string; class: string };

const decisions = decisionsSchema.parse(decisionsJson);
const v1Colors = tokenMap.color.v1 as Record<string, V1>;
const v2Colors = tokenMap.color.v2 as V2[];

export const isV1Color = (name: string): boolean =>
  Object.hasOwn(v1Colors, name);

const candidates = (value: string, usage: Usage, state: State) =>
  v2Colors.filter(
    (t) => t.value === value && t.usage === usage && t.state === state,
  );

export const classify = (q: {
  v1: string;
  usage: Usage;
  state: State;
  context?: Context;
}): Verdict => {
  const v1 = v1Colors[q.v1];
  if (!v1) return { status: "manual", reason: "unknown-token" };

  const same = candidates(v1.value, q.usage, q.state);
  if (same.length === 1 && same[0]) {
    return { status: "auto", reason: "same-value", v2: same[0].token };
  }

  // 결정 스키마에 상태 조건이 없다. 기본 상태 결정을 hover 등에 붙이면 승인되지 않은 변화가 된다
  const token =
    q.state === "default"
      ? decisions.color.find(
          (d) =>
            d.kind === "token" &&
            d.v1 === q.v1 &&
            d.when.usage === q.usage &&
            d.when.context === q.context,
        )
      : undefined;
  if (token?.kind === "token") {
    return {
      status: "decided",
      reason: "decision",
      v2: token.v2,
      decisionId: token.id,
      value: token.value,
    };
  }

  const eq = decisions.color.find(
    (d) => d.kind === "equivalence" && d.from === v1.value,
  );
  if (eq?.kind === "equivalence") {
    const to = candidates(eq.to, q.usage, q.state);
    if (to.length === 1 && to[0]) {
      return {
        status: "decided",
        reason: "equivalence",
        v2: to[0].token,
        decisionId: eq.id,
        value: eq.value,
      };
    }
  }

  return {
    status: "undecided",
    reason:
      same.length > 1
        ? "many-candidates"
        : v1.class === "no-counterpart"
          ? "no-counterpart"
          : "no-candidate",
  };
};

/** 어댑터의 사용처 하나를 판정한다. 읽지 못한 것(manual)은 그대로 둔다 */
export const judge = (site: Site): Item => {
  if (site.manual) return { ...site, status: "manual", reason: site.manual };
  if (!site.usage) {
    return { ...site, status: "manual", reason: "unknown-property" };
  }
  const verdict = classify({
    v1: site.v1,
    usage: site.usage,
    state: site.state ?? "default",
    context: site.context,
  });
  return {
    ...site,
    ...verdict,
    ...(site.branch && stateMayDiffer(site.v1, site.usage, verdict)
      ? { check: "conditional-state" as const }
      : {}),
  };
};

/**
 * 조건식 값을 바꿨는데 조건이 상태일 때 다른 토큰이 맞을 수 있는지.
 * 같은 값·용도의 기본 아닌 상태 토큰이 있거나, 기본 상태용 결정(decided)을 썼으면 true
 */
const stateMayDiffer = (v1: string, usage: Usage, verdict: Verdict) => {
  if (verdict.status === "decided") return true;
  if (verdict.status !== "auto") return false;
  const value = v1Colors[v1]?.value;
  return v2Colors.some(
    (t) => t.value === value && t.usage === usage && t.state !== "default",
  );
};

type Typo = Record<(typeof TYPO_ATTRS)[number], number>;
// fonts@1(BODY_16_M)과 fonts@2(BODY_2_16_M)는 키 이름이 겹치지 않아 한 표로 본다(maps.test.ts가 검사)
const v1Typos: Record<string, Typo> = Object.assign(
  {},
  ...Object.values(tokenMap.typography.v1),
);
const v2Typo = (style: Typo) =>
  tokenMap.typography.v2.find((t) => TYPO_ATTRS.every((a) => t[a] === style[a]))
    ?.token;

/** 글자 스타일: 네 속성이 모두 같으면 auto, 스타일 결정이 있거나 속성 결정을 적용한 뒤 모두 같으면 decided */
export const classifyTypography = (name: string): Verdict => {
  const v1 = Object.hasOwn(v1Typos, name) ? v1Typos[name] : undefined;
  if (!v1) return { status: "manual", reason: "unknown-token" };
  const same = v2Typo(v1);
  if (same) return { status: "auto", reason: "same-value", v2: same };

  const style = decisions.typography.find(
    (d) => d.kind === "style" && d.v1.includes(name),
  );
  if (style?.kind === "style") {
    return {
      status: "decided",
      reason: "decision",
      v2: style.v2,
      decisionId: style.id,
      value: style.value,
    };
  }

  const rules = decisions.typography
    .filter((d) => d.kind === "attribute")
    .filter((d) => v1[d.attribute] === d.from);
  const to = { ...v1 };
  for (const d of rules) to[d.attribute] = d.to;
  const decided = v2Typo(to);
  if (!decided) return { status: "undecided", reason: "no-style" };
  return {
    status: "decided",
    reason: "decision",
    v2: decided,
    decisionId: rules.map((d) => d.id).join(","),
    value: rules.some((d) => d.value === "changed") ? "changed" : "same",
  };
};

const v2Icons = new Set(tokenMap.icon.v2);

/** 아이콘: 이름 결정 → 같은 이름 → 스타일 결정(Outlined)을 붙인 이름 */
export const classifyIcon = (name: string): Verdict => {
  const rename = decisions.icon.find(
    (d) => d.kind === "rename" && d.v1 === name,
  );
  const style = decisions.icon.find((d) => d.kind === "style");
  if (!rename && v2Icons.has(name))
    return { status: "auto", reason: "mapped", v2: name };
  const decision = rename ?? style;
  const v2 =
    decision?.kind === "rename" ? decision.v2 : `${name}${decision?.to ?? ""}`;
  if (!decision || !v2Icons.has(v2))
    return { status: "undecided", reason: "no-icon" };
  return {
    status: "decided",
    reason: "decision",
    v2,
    decisionId: decision.id,
    value: "same",
  };
};
