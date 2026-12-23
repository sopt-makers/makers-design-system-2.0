// 컴포넌트 조회: (v1 컴포넌트, prop, 값) → status. 맵과 디자이너 결정만 본다(ADR 006).
// (1) component-map.json에 있으면 auto(manual로 적은 것은 manual)
// (2) 없으면 조건이 맞는 디자이너 결정(decided)
// (3) 둘 다 없으면 undecided(맵에 rest를 적은 prop은 manual)
// v2에 대응이 없는 컴포넌트는 keep(v1 유지)이다

import mapJson from "./component-map.json" with { type: "json" };
import {
  type ComponentCheck,
  type ComponentManual,
  componentMapSchema,
} from "./component-map.schema.ts";
import decisionsJson from "./decisions.json" with { type: "json" };
import { decisionsSchema } from "./decisions.schema.ts";

const map = componentMapSchema.parse(mapJson);
const decisions = decisionsSchema.parse(decisionsJson).component;

/** v2 prop과 값. 값이 없으면 v1 값을 그대로 쓴다. null이면 prop을 지우고, "keep-v1"이면 요소를 v1으로 둔다 */
export type PropTarget = { prop: string; value?: string } | null | "keep-v1";

export type ComponentLookup =
  | { status: "auto"; to: string }
  | { status: "manual"; reason: ComponentManual; note?: string }
  | { status: "keep"; note?: string }
  | { status: "undecided" };

export type PropLookup =
  | {
      status: "auto";
      to: PropTarget;
      element?: true;
      when?: string;
      add?: Record<string, true | string>;
      check?: ComponentCheck;
    }
  | {
      status: "decided";
      to: PropTarget;
      decisionId: string;
      value: "same" | "changed";
    }
  | { status: "manual"; reason: ComponentManual; note?: string }
  | { status: "undecided" };

export const lookupComponent = (name: string): ComponentLookup => {
  const entry = map.components[name];
  if (!entry) return { status: "undecided" };
  if ("manual" in entry)
    return { status: "manual", reason: entry.manual, note: entry.note };
  if ("keep" in entry) return { status: "keep", note: entry.note };
  return { status: "auto", to: entry.to ?? name };
};

/** value: 문자열 리터럴 값. 식이거나 boolean처럼 값이 없으면 undefined */
export const lookupProp = (
  component: string,
  prop: string,
  value?: string,
): PropLookup => {
  const entry = map.components[component];
  const p = entry && "props" in entry ? entry.props[prop] : undefined;
  if (p && "manual" in p)
    return { status: "manual", reason: p.manual, note: p.note };
  if (p && !p.values) {
    return {
      status: "auto",
      to: { prop: p.to ?? prop },
      ...(p.element ? { element: true } : {}),
      ...(p.when ? { when: p.when } : {}),
      ...(p.add ? { add: p.add } : {}),
      ...(p.check ? { check: p.check } : {}),
    };
  }
  const mapped = value === undefined ? undefined : p?.values?.[value];
  if (p && mapped !== undefined) {
    return { status: "auto", to: { prop: p.to ?? prop, value: mapped } };
  }
  const d = decisions.find(
    (x) =>
      x.component === component &&
      x.prop === prop &&
      (x.from === undefined || x.from === value),
  );
  if (d)
    return { status: "decided", to: d.to, decisionId: d.id, value: d.value };
  if (p?.rest) return { status: "manual", reason: p.rest, note: p.note };
  return { status: "undecided" };
};

/** v1에서 prop을 생략했을 때의 값. 생략한 요소도 이 값으로 판정한다 */
export const v1Defaults = (component: string) => {
  const entry = map.components[component];
  if (!entry || !("props" in entry)) return [];
  return Object.entries(entry.props).flatMap(([prop, p]) =>
    "default" in p && p.default !== undefined
      ? [{ prop, value: p.default }]
      : [],
  );
};

/** v1 기본값을 옮긴 결과가 v2 기본값과 같아 prop을 쓰지 않아도 되는지 */
export const isV2Default = (component: string, to: PropTarget): boolean => {
  const entry = map.components[component];
  if (!entry || !("props" in entry) || typeof to !== "object" || !to)
    return false;
  if (to.value === undefined) return false;
  return entry.v2Defaults?.[to.prop] === to.value;
};

export { map as componentMap, decisions as componentDecisions };
