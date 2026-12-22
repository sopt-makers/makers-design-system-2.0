// 어댑터(규칙)와 공통 판정 사이의 약속. 어댑터는 사용처를 Site로 넘기고, 판정 결과(Item)를 받아 소스를 바꾼다.
import type { Usage } from "../maps/build.ts";

export type { Usage };
export const STATES = [
  "default",
  "hover",
  "pressed",
  "disabled",
  "focused",
] as const;
export type State = (typeof STATES)[number];
export type Context = "gradient";

/** 도구가 코드 모양 때문에 읽지 못한 이유. status는 manual이 된다 */
export type ManualReason =
  | "unknown-token" // v1에 없는 이름(colors.foo)
  | "unknown-property" // 색 속성이 아니거나 속성을 못 찾음
  | "ambiguous-property" // fill, box-shadow처럼 용도를 정하지 않은 속성
  | "mixed-state" // 셀렉터에 상태가 둘 이상
  | "dynamic" // colors[key], 동적 키
  | "indirect" // 변수, 함수 인자, 함수 보간을 거침
  | "conditional" // 삼항, 논리식 안
  | "unsupported-position"; // JSX prop, 기본 인자 등 스타일 밖

/** 어댑터가 넘기는 사용처. manual이 있으면 판정하지 않는다 */
export type Site = {
  line: number;
  v1: string;
  usage?: Usage;
  state?: State;
  context?: Context;
  manual?: ManualReason;
  /** 삼항·논리식의 값 쪽. 조건이 상태(disabled 등)일 수 있지만 도구는 셀렉터로만 상태를 읽는다 */
  branch?: true;
};

export const STATUSES = ["auto", "decided", "undecided", "manual"] as const;
export type Status = (typeof STATUSES)[number];

/** 터미널 요약에 보이는 사유 설명 (undecided, manual) */
export const REASON_LABEL: Record<
  Extract<Verdict, { status: "undecided" | "manual" }>["reason"],
  string
> = {
  "many-candidates": "같은 값의 v2 색이 여러 개라 고를 수 없어요",
  "no-candidate": "이 용도·상태에 맞는 같은 값의 v2 색이 없어요",
  "no-counterpart": "v2에 같은 값의 색이 전혀 없어요",
  "unknown-token": "v1에 없는 색 이름이에요",
  "unknown-property": "색 속성이 아니거나 속성을 찾지 못했어요",
  "ambiguous-property": "fill, box-shadow처럼 용도를 정할 수 없는 속성이에요",
  "mixed-state": "셀렉터에 상태(hover 등)가 둘 이상 섞여 있어요",
  dynamic: "colors[key]처럼 키가 동적이라 읽을 수 없어요",
  indirect: "변수나 함수 인자를 거쳐서 읽을 수 없어요",
  conditional: "삼항·논리식 안이라 바꾸지 않았어요",
  "unsupported-position": "JSX prop, 기본 인자 등 스타일 밖에 쓰였어요",
};

export type Verdict =
  | { status: "auto"; reason: "same-value"; v2: string }
  | {
      status: "decided";
      reason: "decision" | "equivalence";
      v2: string;
      decisionId: string;
      value: "same" | "changed";
    }
  | {
      status: "undecided";
      reason: "many-candidates" | "no-candidate" | "no-counterpart";
    }
  | { status: "manual"; reason: ManualReason };

/**
 * 리포트 items[] 한 칸 (file, rule은 기록할 때 붙인다).
 * check: 바꿨지만 사람이 볼 곳. conditional-state는 조건식 값인데 같은 값의 다른 상태 토큰이 있거나 기본 상태용 결정을 쓴 경우
 */
export type Item = Site & Verdict & { check?: "conditional-state" };
