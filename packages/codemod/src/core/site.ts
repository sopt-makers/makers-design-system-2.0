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
};

export const STATUSES = ["auto", "decided", "undecided", "manual"] as const;
export type Status = (typeof STATUSES)[number];

/** 터미널 요약에 보이는 이름: 다음에 누가 무엇을 하나 */
export const STATUS_LABEL: Record<Status, string> = {
  auto: "자동 변환",
  decided: "디자이너 결정대로 변환",
  undecided: "디자이너 결정 필요",
  manual: "코드 직접 확인",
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

/** 리포트 items[] 한 칸 (file, rule은 기록할 때 붙인다) */
export type Item = Site & Verdict;
