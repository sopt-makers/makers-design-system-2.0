// 어댑터(규칙)와 공통 판정 사이의 약속. 어댑터는 사용처를 Site로 넘기고, 판정 결과(Item)를 받아 소스를 바꾼다.
import type { Usage } from "../maps/build.ts";
import type {
  ComponentCheck,
  ComponentManual,
} from "../maps/component-map.schema.ts";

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
  | "unsupported-position" // JSX prop, 기본 인자 등 스타일 밖
  | "v1-component" // v1 컴포넌트의 prop으로 넘긴 아이콘
  // 컴포넌트
  | ComponentManual // 맵에 manual로 적은 사유
  | "spread" // {...props}
  | "dynamic-value" // 값별로 바꾸는 prop에 식을 넘김
  | "non-jsx" // JSX 요소가 아닌 곳에서 참조
  | "shared-wrapper"; // 같은 styled 래퍼를 쓰는 다른 요소가 막힘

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
  "no-style": "같은 모양의 v2 글자 스타일이 없어요",
  "no-icon": "대응하는 v2 아이콘이 없어요",
  "unknown-token": "v1에 없는 이름이에요",
  "unknown-property": "색 속성이 아니거나 속성을 찾지 못했어요",
  "ambiguous-property": "fill, box-shadow처럼 용도를 정할 수 없는 속성이에요",
  "mixed-state": "셀렉터에 상태(hover 등)가 둘 이상 섞여 있어요",
  dynamic: "colors[key]처럼 키가 동적이라 읽을 수 없어요",
  indirect: "변수나 함수 인자를 거쳐서 읽을 수 없어요",
  conditional: "삼항·논리식 안이라 바꾸지 않았어요",
  "unsupported-position": "JSX prop, 기본 인자 등 스타일 밖에 쓰였어요",
  "v1-component":
    "v1 컴포넌트에 넘긴 아이콘이에요. component를 먼저 실행한 뒤 다시 돌리세요",
  "no-mapping": "대응표와 디자이너 결정에 없는 prop이나 값이에요",
  hook: "훅이나 Provider로 쓰는 방식이 바뀌었어요",
  compound: "하위 컴포넌트 구조가 바뀌었어요",
  structure: "prop 구조가 바뀌었어요",
  logic: "동작을 제품 코드로 옮겨야 해요",
  other: "컴포넌트가 아닌 export예요",
  spread: "{...props}로 넘겨서 어떤 prop인지 알 수 없어요",
  "dynamic-value": "값별로 바꾸는 prop에 식을 넘겨서 값을 알 수 없어요",
  "non-jsx": "JSX 요소가 아닌 곳(styled(), 타입, 변수 등)에서 참조했어요",
  "shared-wrapper":
    "같은 styled 래퍼를 쓰는 다른 요소를 바꿀 수 없어서 같이 뒀어요",
};

/** 바꿨지만 사람이 볼 이유 */
export type Check =
  | "conditional-state" // 조건식 값인데 같은 값의 다른 상태 토큰이 있거나 기본 상태용 결정을 쓴 경우
  | "icon-stroke" // v2 아이콘은 선이 아니라 면이라 stroke를 주면 두꺼워짐
  | "icon-size" // 크기를 안 정한 v1 아이콘은 부모 폭을 채우고 v2는 24px
  | "wrapper-state" // styled 래퍼에 직접 쓴 :hover, :active 스타일이 v2 셀렉터에 밀릴 수 있음
  | ComponentCheck; // 맵에 check로 적은 동작 차이

/** 터미널 요약의 "이 중 n건은 ..." 문구와 목록에 붙는 이름 */
export const CHECK_LABEL: Record<Check, { text: string; tag: string }> = {
  "conditional-state": {
    text: "삼항·논리식 값이라 기본 상태로 판정했어요. 조건이 disabled 등 상태면 토큰을 고치세요",
    tag: "상태 확인",
  },
  "icon-stroke": {
    text: "아이콘에 stroke를 줬어요. v2 아이콘은 면으로 그려서 두꺼워지니 color로 바꾸세요",
    tag: "stroke 확인",
  },
  "icon-size": {
    text: "아이콘 크기를 안 정했어요. v1은 부모 폭을 채우고 v2는 24px이에요. 부모 CSS로 정했으면 괜찮아요",
    tag: "크기 확인",
  },
  "wrapper-state": {
    text: "styled 래퍼에 :hover나 :active 스타일이 있어요. v2 스타일에 밀릴 수 있으니 확인하세요",
    tag: "래퍼 스타일 확인",
  },
  "search-click": {
    text: "SearchField라 돋보기를 눌러 검색할 수 없어요. v2는 Enter로만 검색해요",
    tag: "동작 확인",
  },
};

export type Verdict =
  | { status: "auto"; reason: "same-value" | "mapped"; v2: string }
  | {
      status: "decided";
      reason: "decision" | "equivalence";
      v2: string;
      decisionId: string;
      value: "same" | "changed";
    }
  | {
      status: "undecided";
      reason:
        | "many-candidates"
        | "no-candidate"
        | "no-counterpart"
        | "no-style" // 네 속성이 모두 같은 v2 글자 스타일이 없음
        | "no-icon" // 대응하는 이름의 v2 아이콘이 없음
        | "no-mapping";
    }
  | { status: "manual"; reason: ManualReason };

/** 리포트 items[] 한 칸 (file, rule은 기록할 때 붙인다). check는 바꿨지만 사람이 볼 곳 */
export type Item = Site & Verdict & { check?: Check };
