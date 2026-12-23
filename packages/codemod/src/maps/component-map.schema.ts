// component-map.json(개발자가 쓰는 v1 → v2 컴포넌트 API 대응)의 형식.
// 여기 적은 것은 auto로 바뀐다. 디자이너가 정할 것은 decisions.json의 component에 둔다(ADR 006).
import { z } from "zod";

/** 코드 모양이나 구현 방식이 달라 도구가 바꾸지 않는 이유. status는 manual이 된다 */
export const COMPONENT_MANUAL = [
  "hook", // useToast처럼 훅·Provider로 쓰는 방식이 바뀜
  "compound", // Dialog.Footer처럼 하위 컴포넌트 구조가 바뀜
  "structure", // 여러 prop을 객체로 묶는 등 prop 구조가 바뀜
  "logic", // validationFn처럼 동작을 제품 코드로 옮겨야 함
  "other", // 컴포넌트가 아닌 export
] as const;

/** 바꾸지만 v2의 동작이 달라서 사람이 확인할 이유 */
export const COMPONENT_CHECK = [
  "search-click", // v1 SearchField는 돋보기 버튼으로도 검색하지만 v2는 Enter뿐
] as const;

const note = z.string().optional();
const manual = z.strictObject({ manual: z.enum(COMPONENT_MANUAL), note });

const prop = z.union([
  z.strictObject({
    /** v2 prop 이름. 없으면 같은 이름 */
    to: z.string().optional(),
    /** v1 값 → v2 값. 없으면 값을 그대로 넘긴다. 적지 않은 v1 값은 디자이너 결정이 없으면 undecided */
    values: z.record(z.string(), z.string()).optional(),
    /** v1에서 생략했을 때의 값. 생략한 요소도 이 값으로 판정한다 */
    default: z.string().optional(),
    /** `LeftIcon={IconX}` → `leftAddon={<IconX />}`. 값이 식별자일 때만 바꾼다 */
    element: z.literal(true).optional(),
    /** 이 v1 prop이 참일 때만 값을 넘긴다: `helperText={isError ? errorMessage : undefined}`. 그 prop이 없으면 manual */
    when: z.string().optional(),
    /** 이 prop이 있으면 같이 쓰는 v2 prop. true는 `showCount`처럼 값 없이 쓴다 */
    add: z
      .record(z.string(), z.union([z.literal(true), z.string()]))
      .optional(),
    /** values에 없는 v1 값을 undecided 대신 이 사유의 manual로 본다(디자이너가 정할 것이 아닐 때) */
    rest: z.enum(COMPONENT_MANUAL).optional(),
    /** 바꾸되 이 사유로 확인할 곳에 올린다 */
    check: z.enum(COMPONENT_CHECK).optional(),
    note,
  }),
  manual,
]);

/** v2에 대응이 없어 v1을 그대로 쓴다. 도구는 바꾸지 않고 v1 유지로 보고한다 */
const keep = z.strictObject({ keep: z.literal(true), note });

const component = z.union([
  z.strictObject({
    /** v2 컴포넌트 이름. 없으면 같은 이름 */
    to: z.string().optional(),
    /** v2 prop의 기본값. v1 기본값을 옮긴 결과가 이 값과 같으면 prop을 쓰지 않는다 */
    v2Defaults: z.record(z.string(), z.string()).optional(),
    /** 적지 않은 v1 prop은 디자이너 결정이 없으면 undecided */
    props: z.record(z.string(), prop),
    note,
  }),
  manual,
  keep,
]);

export const componentMapSchema = z.strictObject({
  components: z.record(z.string(), component),
});

export type ComponentMap = z.infer<typeof componentMapSchema>;
export type ComponentEntry = ComponentMap["components"][string];
export type PropEntry = Extract<
  ComponentEntry,
  { props: unknown }
>["props"][string];
export type ComponentManual = (typeof COMPONENT_MANUAL)[number];
export type ComponentCheck = (typeof COMPONENT_CHECK)[number];
