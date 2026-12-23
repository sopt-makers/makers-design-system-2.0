// 컴포넌트 판정: v1 JSX 요소 하나 → Verdict와 바꿀 내용. 요소 하나가 리포트 한 항목이다(ADR 007).
// prop 하나라도 막히면(undecided, manual) 요소 전체를 바꾸지 않는다.
import {
  componentDecisions,
  componentMap,
  isV2Default,
  lookupComponent,
  lookupProp,
  type PropLookup,
  v1Defaults,
} from "../maps/component.ts";
import v1Json from "../maps/v1/ui@2.11.0.json" with { type: "json" };
import type { Check, Verdict } from "./site.ts";

const v1Props = (component: string): Record<string, string[]> =>
  (v1Json.exports as Record<string, { props?: Record<string, string[]> }>)[
    component
  ]?.props ?? {};

/** 규칙이 JSX 속성을 읽어 넘기는 모양. value는 문자열이나 숫자 리터럴일 때만, expr는 값의 소스 문자열(boolean shorthand면 없음) */
export type Attr =
  | { kind: "spread" }
  | { kind: "literal"; name: string; value: string; expr?: string }
  | { kind: "identifier"; name: string; id: string; expr?: string }
  | { kind: "other"; name: string; expr?: string }; // boolean shorthand, 그 밖의 식

/** v1 속성 이름 → v2 prop(null이면 지움). element면 값 식별자를 `<X />`로 감싸고, when이면 `{when ? 값 : undefined}`로 감싼다 */
export type Edit = {
  prop: string;
  value?: string;
  element?: true;
  when?: string;
} | null;

export type Change = {
  tag: string;
  edits: Map<string, Edit>;
  /** 생략한 v1 기본값을 옮기거나 맵의 add로 새로 쓰는 prop. true는 값 없이 쓴다 */
  added: { prop: string; value: string | true }[];
};

export type ElementResult =
  | { keep: true }
  | {
      keep?: undefined;
      v1: string;
      verdict: Verdict;
      change?: Change;
      check?: Check;
    };

/** 값마다 다르게 바꾸는 prop인지. 그렇다면 식으로 넘긴 값은 판정할 수 없다 */
const byValue = (component: string, prop: string): boolean => {
  const entry = componentMap.components[component];
  const p = entry && "props" in entry ? entry.props[prop] : undefined;
  if (p && !("manual" in p) && p.values) return true;
  return componentDecisions.some(
    (d) => d.component === component && d.prop === prop && d.from !== undefined,
  );
};

const blocked = (v1: string, r: PropLookup): ElementResult =>
  r.status === "manual"
    ? { v1, verdict: { status: "manual", reason: r.reason } }
    : { v1, verdict: { status: "undecided", reason: "no-mapping" } };

const manual = (
  v1: string,
  reason: Extract<Verdict, { status: "manual" }>["reason"],
): ElementResult => ({ v1, verdict: { status: "manual", reason } });

export const judgeElement = (
  component: string,
  attrs: Attr[],
): ElementResult => {
  const c = lookupComponent(component);
  if (c.status === "keep") return { keep: true };
  if (c.status === "manual") return manual(component, c.reason);
  if (c.status === "undecided")
    return {
      v1: component,
      verdict: { status: "undecided", reason: "no-mapping" },
    };

  const known = v1Props(component);
  const edits = new Map<string, Edit>();
  const added: Change["added"] = [];
  const decisions: { id: string; value: "same" | "changed" }[] = [];
  let check: Check | undefined;
  const use = (r: PropLookup) => {
    if (r.status === "decided")
      decisions.push({ id: r.decisionId, value: r.value });
  };

  for (const attr of attrs) {
    if (attr.kind === "spread") return manual(`${component} {...}`, "spread");
    if (!(attr.name in known)) continue; // HTML 속성 등은 그대로 넘긴다
    const value = attr.kind === "literal" ? attr.value : undefined;
    const label = `${component} ${attr.name}${value === undefined ? "" : `=${value}`}`;
    const r = lookupProp(component, attr.name, value);
    if (
      r.status === "undecided" &&
      value === undefined &&
      byValue(component, attr.name)
    )
      return manual(label, "dynamic-value");
    if (r.status === "undecided" || r.status === "manual")
      return blocked(label, r);
    if (r.to === "keep-v1") return { keep: true };
    if (r.status === "auto" && r.element && attr.kind !== "identifier")
      return manual(label, "dynamic-value");
    use(r);
    if (r.status === "auto" && r.check) check = r.check;
    let when: string | undefined;
    if (r.status === "auto" && r.when) {
      const cond = attrs.find(
        (a): a is Exclude<Attr, { kind: "spread" }> =>
          a.kind !== "spread" && a.name === r.when,
      );
      // 조건 prop이 없으면 v1에서는 보이지 않던 값이라 옮기면 화면이 바뀐다
      if (!cond) return manual(`${label} (${r.when} 없음)`, "structure");
      when = cond.expr; // boolean shorthand(isError)면 항상 참이라 감싸지 않는다
    }
    edits.set(
      attr.name,
      r.to && {
        ...r.to,
        ...(r.status === "auto" && r.element ? { element: true as const } : {}),
        ...(when ? { when } : {}),
      },
    );
    if (r.status === "auto" && r.add) {
      for (const [prop, value] of Object.entries(r.add))
        if (!attrs.some((a) => a.kind !== "spread" && a.name === prop))
          added.push({ prop, value });
    }
  }

  // 생략한 prop은 v1 기본값으로 그려지므로 같은 규칙으로 판정한다
  const present = new Set(
    attrs.flatMap((a) => (a.kind === "spread" ? [] : [a.name])),
  );
  for (const { prop, value } of v1Defaults(component)) {
    if (present.has(prop)) continue;
    const r = lookupProp(component, prop, value);
    if (r.status === "undecided" || r.status === "manual")
      return blocked(`${component} ${prop}=${value} (생략)`, r);
    if (r.to === "keep-v1") return { keep: true };
    use(r);
    if (r.to && !isV2Default(component, r.to))
      added.push({ prop: r.to.prop, value: r.to.value ?? value });
  }

  // Button theme과 variant처럼 두 v1 prop이 같은 v2 prop이 되면 고를 수 없다
  const written = [
    ...[...edits.values()].flatMap((e) => (e ? [e.prop] : [])),
    ...added.map((a) => a.prop),
  ];
  const twice = written.find((p, i) => written.indexOf(p) !== i);
  if (twice) return manual(`${component} ${twice}`, "structure");

  const tag = c.to;
  const v2 = [
    tag,
    ...[...edits.values()].flatMap((e) =>
      e?.value === undefined ? [] : [`${e.prop}=${e.value}`],
    ),
    ...added.map((a) => `${a.prop}=${a.value}`),
  ].join(" ");
  const change = { tag, edits, added };
  if (decisions.length === 0)
    return {
      v1: component,
      verdict: { status: "auto", reason: "mapped", v2 },
      change,
      check,
    };
  return {
    v1: component,
    verdict: {
      status: "decided",
      reason: "decision",
      v2,
      decisionId: decisions.map((d) => d.id).join(","),
      value: decisions.some((d) => d.value === "changed") ? "changed" : "same",
    },
    change,
    check,
  };
};
