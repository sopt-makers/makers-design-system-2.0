import { applyTransform, defineTest } from "jscodeshift/src/testUtils.js";
import { expect, it } from "vitest";
import { brief, itemsOf, statuses } from "../../../../test/fixture-report.ts";
import * as rule from "../index.ts";

const FIXTURES = ["basic", "shorthand", "states", "manual", "imports"];

for (const fixture of FIXTURES) {
  defineTest(import.meta.dirname, "index.ts", null, fixture, { parser: "tsx" });
}

it("basic: 네 status가 모두 나온다", () => {
  expect(statuses(itemsOf(rule, import.meta.dirname, "basic"))).toEqual([
    "auto",
    "decided",
    "manual",
    "undecided",
  ]);
});

it.each(FIXTURES)("%s 판정", (fixture) => {
  expect(brief(itemsOf(rule, import.meta.dirname, fixture))).toMatchSnapshot();
});

it("stitches 객체 키 '&:not(:disabled)' 안의 토큰은 manual(mixed-state)", () => {
  const out = applyTransform(
    rule,
    {},
    {
      path: "x.tsx",
      source: `const A = styled("button", { "&:not(:disabled)": { backgroundColor: "$gray800" } });`,
    },
    { parser: "tsx" },
  );
  expect(out).toContain('"$gray800"');
});
