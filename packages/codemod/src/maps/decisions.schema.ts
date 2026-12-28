// decisions.json(디자이너 결정)의 형식. classify가 런타임에 이 스키마로 검증한다.
// design-tokens를 import하지 않는다(CLI 번들에 들어가도 되도록).
import { z } from "zod";

export const TYPO_ATTRS = [
  "fontWeight",
  "fontSize",
  "lineHeight",
  "letterSpacing",
] as const;

const common = {
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  /** 디자이너 질문 번호. "figma"는 v2 지면을 보고 정했고 디자이너 확인 전인 것 */
  source: z.string().regex(/^(Q\d+|figma)$/),
  note: z.string().optional(),
};
/** 실제 픽셀 값이 그대로인지(same) 바뀌는지(changed) */
const value = z.enum(["same", "changed"]);

/** 맵과 같은 정규화 형식: 대문자 6자리 hex 또는 공백 없는 rgba(r,g,b,a) */
const normalizedColor = z
  .string()
  .regex(/^(#[0-9A-F]{6}|rgba\(\d{1,3},\d{1,3},\d{1,3},(0|1|0?\.\d+)\))$/);

const colorDecision = z.discriminatedUnion("kind", [
  /** from 값을 to 값과 같은 값으로 본다(Q1). 정확히 같은 값만 대상이다 */
  z.strictObject({
    ...common,
    kind: z.literal("equivalence"),
    from: normalizedColor,
    to: normalizedColor,
    value,
  }),
  /** v1 토큰을 조건(용도, 문맥)에서 v2 토큰으로 바꾼다 */
  z.strictObject({
    ...common,
    kind: z.literal("token"),
    v1: z.string(),
    when: z.strictObject({
      usage: z.enum(["fg", "bg", "stroke"]),
      context: z.enum(["gradient"]).optional(),
    }),
    v2: z.string(),
    value,
  }),
]);

const typographyDecision = z.discriminatedUnion("kind", [
  /** 속성 하나를 바꾸는 규칙. 적용 뒤 4개 속성이 v2 스타일과 정확히 같을 때만 decision이다 */
  z.strictObject({
    ...common,
    kind: z.literal("attribute"),
    attribute: z.enum(TYPO_ATTRS),
    from: z.number(),
    to: z.number(),
    value,
  }),
  /** v1 스타일을 v2 스타일로 직접 짝짓는다. 속성 규칙보다 먼저 본다 */
  z.strictObject({
    ...common,
    kind: z.literal("style"),
    v1: z.array(z.string()).min(1),
    v2: z.string(),
    value,
  }),
]);

const iconDecision = z.discriminatedUnion("kind", [
  z.strictObject({
    ...common,
    kind: z.literal("style"),
    to: z.literal("Outlined"),
  }),
  z.strictObject({
    ...common,
    kind: z.literal("rename"),
    v1: z.string(),
    v2: z.string(),
  }),
]);

/**
 * 컴포넌트 prop을 디자이너가 정한 v2 prop·값으로 바꾼다. from이 없으면 그 prop의 모든 값에 적용한다.
 * to가 null이면 prop을 지우고, "keep-v1"이면 그 요소를 v1 컴포넌트로 둔다. component, prop, from은 v1 이름이다
 */
const componentDecision = z.strictObject({
  ...common,
  kind: z.literal("prop"),
  component: z.string(),
  prop: z.string(),
  from: z.string().optional(),
  to: z.union([
    z.strictObject({ prop: z.string(), value: z.string().optional() }),
    z.null(),
    z.literal("keep-v1"),
  ]),
  value,
});

const dupes = (keys: string[]) =>
  keys.filter((key, i) => keys.indexOf(key) !== i);

export const decisionsSchema = z
  .strictObject({
    color: z.array(colorDecision),
    typography: z.array(typographyDecision),
    icon: z.array(iconDecision),
    component: z.array(componentDecision),
    notes: z.array(z.string()),
  })
  .superRefine((d, ctx) => {
    const issue = (message: string) =>
      ctx.addIssue({ code: "custom", message });
    const ids = [...d.color, ...d.typography, ...d.icon, ...d.component].map(
      (x) => x.id,
    );
    for (const id of dupes(ids)) issue(`id 중복: ${id}`);
    // classify가 (v1, usage, context) 한 번 조회로 결정을 찾을 수 있어야 한다
    const tokenKeys = d.color.flatMap((x) =>
      x.kind === "token"
        ? [`${x.v1}|${x.when.usage}|${x.when.context ?? ""}`]
        : [],
    );
    for (const key of dupes(tokenKeys)) issue(`같은 조건의 결정 중복: ${key}`);
    const equivFrom = d.color.flatMap((x) =>
      x.kind === "equivalence" ? [x.from] : [],
    );
    for (const key of dupes(equivFrom)) issue(`equivalence from 중복: ${key}`);
    // 속성 규칙은 한꺼번에 적용한다. 같은 (속성, from)이 둘이거나
    // 한 규칙의 to가 다른 규칙의 from이면 적용 순서가 결과를 바꾸므로 막는다
    const attributes = d.typography.filter((x) => x.kind === "attribute");
    const ruleKeys = attributes.map((x) => `${x.attribute}|${x.from}`);
    for (const key of dupes(ruleKeys)) issue(`속성 규칙 중복: ${key}`);
    const styles = d.typography.flatMap((x) =>
      x.kind === "style" ? x.v1 : [],
    );
    for (const key of dupes(styles)) issue(`글자 스타일 결정 중복: ${key}`);
    for (const x of attributes) {
      if (ruleKeys.includes(`${x.attribute}|${x.to}`)) {
        issue(`속성 규칙이 이어진다: ${x.id}`);
      }
    }
    const renames = d.icon.flatMap((x) => (x.kind === "rename" ? [x.v1] : []));
    for (const key of dupes(renames)) issue(`아이콘 rename 중복: ${key}`);
    // 값 결정(from 있음)과 prop 전체 결정(from 없음)이 같은 prop에 있으면 어느 쪽인지 모호하다
    const propKeys = d.component.map(
      (x) => `${x.component}|${x.prop}|${x.from ?? "*"}`,
    );
    for (const key of dupes(propKeys)) issue(`컴포넌트 결정 중복: ${key}`);
    for (const x of d.component) {
      if (
        x.from !== undefined &&
        propKeys.includes(`${x.component}|${x.prop}|*`)
      ) {
        issue(`컴포넌트 결정이 prop 전체 결정과 겹친다: ${x.id}`);
      }
    }
  });

export type Decisions = z.infer<typeof decisionsSchema>;
export type ColorDecision = Decisions["color"][number];
export type TypographyDecision = Decisions["typography"][number];
export type ComponentDecision = Decisions["component"][number];
