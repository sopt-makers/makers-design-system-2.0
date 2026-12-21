import { defineTest } from "jscodeshift/src/testUtils.js";
import { expect, it } from "vitest";
import { brief, itemsOf, recordsOf } from "../../../../test/fixture-report.ts";
import * as rule from "../index.ts";

const FIXTURES = [
  "rename-props",
  "defaults",
  "decided",
  "addon",
  "alias",
  "imports",
  "wrapper",
  "textarea",
  // 바뀌면 안 되는 것: output이 input과 같다
  "keep",
  "manual",
];

for (const fixture of FIXTURES) {
  defineTest(import.meta.dirname, "index.ts", null, fixture, { parser: "tsx" });
}

it.each(FIXTURES)("%s 판정", (fixture) => {
  expect(brief(itemsOf(rule, import.meta.dirname, fixture))).toMatchSnapshot();
});

it("v1 유지 컴포넌트는 항목 대신 kept로 남는다", () => {
  const [record] = recordsOf(rule, import.meta.dirname, "keep");
  expect(record?.kept).toEqual(["Skeleton"]);
  expect(record?.items.map((i) => i.v1)).not.toContain("Skeleton");
});
