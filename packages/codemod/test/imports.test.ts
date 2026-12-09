import jscodeshift from "jscodeshift";
import { applyTransform } from "jscodeshift/src/testUtils.js";
import { describe, expect, it } from "vitest";
import { removeV1Colors } from "../src/core/imports.ts";
import * as colorImport from "../src/transforms/color-import/index.ts";

const run = (source: string) =>
  applyTransform(colorImport, {}, { path: "x.tsx", source }, { parser: "tsx" });

describe("v1 import를 지울 때 주석", () => {
  it("(1) 맨 위 주석 + 첫 import가 v1 colors → 주석을 다음 문장으로 옮긴다", () => {
    const out = run(
      [
        "// @ts-nocheck",
        "/* eslint-disable */",
        'import { colors } from "@sopt-makers/colors";',
        'import { styled } from "stitches.config";',
        "",
        'const A = styled("div", { color: colors.gray10 });',
      ].join("\n"),
    );
    expect(out).toBe(
      [
        "// @ts-nocheck",
        "/* eslint-disable */",
        'import { styled } from "stitches.config";',
        'import { colors } from "@sopt-mds/design-tokens";',
        "",
        'const A = styled("div", { color: colors.fg.neutral.bold });',
      ].join("\n"),
    );
  });

  it("(2) 파일에 그 import만 있고 다음 문장이 없으면 주석만 남긴다", () => {
    const j = jscodeshift.withParser("tsx");
    const root = j(
      '// license\n/* eslint-disable */\nimport { colors } from "@sopt-makers/colors";\n',
    );
    removeV1Colors(j, root);
    const out = root.toSource();
    expect(out).toContain("// license");
    expect(out).toContain("/* eslint-disable */");
    expect(out).not.toContain("@sopt-makers/colors");
  });

  it("(3) import 사이의 주석은 지우는 import와 같이 지우고, 다른 import의 주석은 둔다", () => {
    const out = run(
      [
        "// header",
        'import { styled } from "stitches.config";',
        "// v1 색",
        'import { colors } from "@sopt-makers/colors";',
        "// 아이콘",
        'import { Icon } from "./Icon";',
        "",
        'const A = styled("div", { color: colors.gray10 });',
      ].join("\n"),
    );
    expect(out).not.toContain("// v1 색");
    expect(out).toContain("// header");
    expect(out).toContain('// 아이콘\nimport { Icon } from "./Icon";');
  });
});
