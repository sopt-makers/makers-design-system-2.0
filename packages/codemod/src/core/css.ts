// CSS 텍스트에서 용도와 상태를 읽는다. 어댑터(템플릿, 객체, 문자열)가 같이 쓴다.
import type { ManualReason, State, Usage } from "./site.ts";

const camel = (prop: string) =>
  prop
    .trim()
    .replace(/^-+/, "")
    .replace(/-([a-z])/g, (_, c) => c.toUpperCase());

const STROKE =
  /^(border(Top|Right|Bottom|Left|Block|Inline)?(Start|End)?(Color)?|outline(Color)?)$/;
const USAGE: Record<string, Usage> = {
  color: "fg",
  caretColor: "fg",
  textDecorationColor: "fg",
  background: "bg",
  backgroundColor: "bg",
};
/** 색이 들어가지만 용도를 아직 정하지 않은 속성. 제품에서 쓰는 횟수를 센 뒤 정한다 */
const AMBIGUOUS = new Set([
  "fill",
  "stroke",
  "boxShadow",
  "textShadow",
  "filter",
  "backdropFilter",
  "backgroundImage",
  "accentColor",
  "columnRuleColor",
  "stopColor",
  "floodColor",
  "lightingColor",
  "textDecoration",
  "webkitTextFillColor",
]);

/** CSS 속성(camelCase 또는 kebab-case) → 용도. 모르면 manual 이유 */
export const usageOf = (prop: string): Usage | ManualReason => {
  const key = camel(prop);
  if (USAGE[key]) return USAGE[key];
  if (STROKE.test(key)) return "stroke";
  return AMBIGUOUS.has(key) ? "ambiguous-property" : "unknown-property";
};

const STATE_PATTERNS: [RegExp, State][] = [
  [/:hover\b/, "hover"],
  [/:active\b/, "pressed"],
  [/:disabled\b|\[disabled\]|\[aria-disabled/, "disabled"],
  [/:focus(-visible|-within)?\b/, "focused"],
];

/** 감싸는 셀렉터들 → 상태. 상태가 둘 이상이거나 :not(...)이 있으면 null(manual mixed-state) */
export const stateOf = (selectors: string[]): State | null => {
  // :not(:disabled)는 "disabled가 아닐 때"라 상태를 정할 수 없다
  if (selectors.some((s) => s.includes(":not("))) return null;
  const found = new Set<State>();
  // @media (hover:hover) 같은 at-rule은 상태가 아니다
  for (const s of selectors.filter((s) => !s.trimStart().startsWith("@"))) {
    for (const [re, state] of STATE_PATTERNS) if (re.test(s)) found.add(state);
  }
  if (found.size > 1) return null;
  return [...found][0] ?? "default";
};

/**
 * 선언 값 안에서 아직 닫히지 않은 *-gradient( 안인지.
 * 문맥이 gradient인 결정이 없으면 판정 결과를 바꾸지 않고 리포트 항목의 context로만 남는다.
 * 그라데이션 전용 결정(decisions.schema.ts의 when.context)이 있으면 판정에 쓰인다
 */
export const inGradient = (valueBefore: string): boolean => {
  const at = valueBefore.lastIndexOf("gradient(");
  if (at < 0) return false;
  let depth = 0;
  for (const ch of valueBefore.slice(at)) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
  }
  return depth > 0;
};

/**
 * 템플릿 CSS에서 ${} 바로 앞 텍스트를 읽어 속성, 감싸는 셀렉터, 그라데이션 여부를 돌려준다.
 * 앞쪽 ${}는 호출하는 쪽에서 자리표시 문자로 바꿔 넘긴다.
 */
export const templateContext = (
  textBefore: string,
): { prop?: string; selectors: string[]; gradient: boolean } => {
  const text = textBefore.replace(/\/\*[\s\S]*?\*\//g, "");
  const selectors: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "{") {
      selectors.push(text.slice(start, i).trim());
      start = i + 1;
    } else if (ch === "}") {
      selectors.pop();
      start = i + 1;
    } else if (ch === ";") {
      start = i + 1;
    }
  }
  const decl = text.slice(start);
  const m = decl.match(/^\s*([-\w]+)\s*:([\s\S]*)$/);
  return {
    prop: m?.[1],
    selectors,
    gradient: m ? inGradient(m[2] ?? "") : false,
  };
};
