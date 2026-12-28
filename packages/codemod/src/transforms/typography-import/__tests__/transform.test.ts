import { defineTest } from "jscodeshift/src/testUtils.js";
import { expect, it } from "vitest";
import { brief, itemsOf } from "../../../../test/fixture-report.ts";
import * as rule from "../index.ts";

const FIXTURES = ["emotion-template", "object-spread", "manual"];

for (const fixture of FIXTURES) {
  defineTest(import.meta.dirname, "index.ts", null, fixture, { parser: "tsx" });
}

it.each(FIXTURES)("%s 판정", (fixture) => {
  expect(brief(itemsOf(rule, import.meta.dirname, fixture))).toMatchSnapshot();
});
