import { applyTransform, defineTest } from "jscodeshift/src/testUtils.js";
import { expect, it } from "vitest";
import { brief, itemsOf, statuses } from "../../../../test/fixture-report.ts";
import * as rule from "../index.ts";

const FIXTURES = [
  "emotion-template",
  "emotion-object",
  "stitches-object",
  "shared-text",
];
const CONDITIONAL = "conditional";
defineTest(import.meta.dirname, "index.ts", null, CONDITIONAL, { parser: "tsx" });
it("conditional 판정", () => {
  expect(brief(itemsOf(rule, import.meta.dirname, CONDITIONAL))).toMatchSnapshot();
});
const IMPORT_FIXTURES = [
  "imports-partial",
  "imports-existing-v2",
  "imports-merge",
];

for (const fixture of IMPORT_FIXTURES) {
  defineTest(import.meta.dirname, "index.ts", null, fixture, { parser: "tsx" });
}

for (const fixture of FIXTURES) {
  defineTest(import.meta.dirname, "index.ts", null, fixture, { parser: "tsx" });

  it(`${fixture}: 네 status가 모두 나온다`, () => {
    expect(statuses(itemsOf(rule, import.meta.dirname, fixture))).toEqual([
      "auto",
      "decided",
      "manual",
      "undecided",
    ]);
  });
}

it.each(FIXTURES)("%s 판정", (fixture) => {
  expect(brief(itemsOf(rule, import.meta.dirname, fixture))).toMatchSnapshot();
});

it("템플릿 셀렉터 &:not(:disabled) 안의 참조는 바꾸지 않는다", () => {
  const source = [
    'import { css } from "@emotion/react";',
    'import { colors } from "@sopt-makers/colors";',
    "const a = css`",
    "  &:not(:disabled) {",
    `    background-color: \${colors.gray800};`,
    "  }",
    "`;",
  ].join("\n");
  const out = applyTransform(
    rule,
    {},
    { path: "x.tsx", source },
    { parser: "tsx" },
  );
  expect(out).toContain(`\${colors.gray800}`);
});

it.each([
  ["../../Text", "src/components/common/feed/A/index.tsx", true],
  ["./Text", "src/components/mySoptReport/index.tsx", false],
])("상대 경로 %s는 공용 Text인지 파일 위치로 구분한다", (from, path, shared) => {
  const source = [
    `import Text from "${from}";`,
    'import { colors } from "@sopt-makers/colors";',
    "export const A = () => <Text color={colors.gray10} />;",
  ].join("\n");
  const out = applyTransform(rule, {}, { path, source }, { parser: "tsx" });
  expect(out.includes("colors.fg.neutral.bold")).toBe(shared);
});
