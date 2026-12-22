import { describe, expect, it } from "vitest";
import {
  inGradient,
  stateOf,
  templateContext,
  usageOf,
} from "../src/core/css.ts";

describe("usageOf", () => {
  it.each([
    ["color", "fg"],
    ["caret-color", "fg"],
    ["background", "bg"],
    ["backgroundColor", "bg"],
    ["border", "stroke"],
    ["border-bottom", "stroke"],
    ["borderLeftColor", "stroke"],
    ["outline", "stroke"],
    ["boxShadow", "ambiguous-property"],
    ["fill", "ambiguous-property"],
    ["borderRadius", "unknown-property"],
    ["primary", "unknown-property"],
  ])("%s → %s", (prop, usage) => {
    expect(usageOf(prop)).toBe(usage);
  });
});

describe("stateOf", () => {
  it.each([
    [[], "default"],
    [["&:hover"], "hover"],
    [["&&:active"], "pressed"],
    [["&:disabled"], "disabled"],
    [["&[aria-disabled='true']"], "disabled"],
    [["&:focus-visible"], "focused"],
    [["@media (max-width: 768px)", "& > span"], "default"],
    [["@media (hover:hover)"], "default"],
    [["@media (hover:hover)", "&:hover"], "hover"],
    [["&:hover", "&:disabled"], null],
    [["&:not(:disabled):hover"], null],
  ])("%j → %s", (selectors, state) => {
    expect(stateOf(selectors)).toBe(state);
  });
});

describe("templateContext", () => {
  it("속성과 감싸는 셀렉터를 읽는다", () => {
    expect(
      templateContext("\n  color: red;\n  &:hover {\n    background-color: "),
    ).toEqual({
      prop: "background-color",
      selectors: ["&:hover"],
      gradient: false,
    });
  });

  it("닫힌 블록의 셀렉터는 빠진다", () => {
    expect(
      templateContext("&:hover { color: x; }\n border: 1px solid ").selectors,
    ).toEqual([]);
  });

  it("그라데이션 안", () => {
    expect(
      templateContext("background: linear-gradient(180deg, x 0%, ").gradient,
    ).toBe(true);
    expect(inGradient("linear-gradient(x, y) ")).toBe(false);
  });

  it("속성이 없으면(셀렉터 자리) prop이 없다", () => {
    expect(templateContext("& ").prop).toBeUndefined();
  });
});

// :not(...) 안의 상태는 "그 상태가 아닐 때"라서 상태를 정할 수 없다 → null(mixed-state)
describe(":not(...) 셀렉터", () => {
  it.each([
    ["&:not(:disabled)"],
    ["&:not([disabled])"],
    ["&:not(:hover)"],
  ])("객체 키 %s → null", (key) => {
    expect(stateOf([key])).toBeNull();
  });

  it("템플릿 셀렉터 &:not(:disabled) { → null", () => {
    const ctx = templateContext("&:not(:disabled) {\n  background-color: ");
    expect(stateOf(ctx.selectors)).toBeNull();
  });
});
