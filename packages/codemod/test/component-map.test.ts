import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  componentDecisions,
  componentMap,
  isV2Default,
  lookupComponent,
  lookupProp,
  type PropLookup,
  type PropTarget,
  v1Defaults,
} from "../src/maps/component.ts";
import decisionsJson from "../src/maps/decisions.json";
import { decisionsSchema } from "../src/maps/decisions.schema.ts";
import v1Json from "../src/maps/v1/ui@2.11.0.json";

type V1Export = {
  kind: string;
  props?: Record<string, string[]>;
  members?: string[];
};
const v1 = v1Json.exports as Record<string, V1Export>;
const entries = Object.entries(componentMap.components);

describe("v1 참조가 스냅샷에 있다", () => {
  it("맵", () => {
    const missing: string[] = [];
    for (const [name, entry] of entries) {
      const exp = v1[name];
      if (!exp) {
        missing.push(name);
        continue;
      }
      if (!("props" in entry)) continue;
      for (const [prop, p] of Object.entries(entry.props)) {
        const values = exp.props?.[prop];
        if (!values) {
          missing.push(`${name}.${prop}`);
          continue;
        }
        if ("manual" in p || values.length === 0) continue;
        for (const v of [
          ...Object.keys(p.values ?? {}),
          ...(p.default ? [p.default] : []),
        ]) {
          if (!values.includes(v)) missing.push(`${name}.${prop}=${v}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("디자이너 결정", () => {
    const missing = componentDecisions.flatMap((d) => {
      const values = v1[d.component]?.props?.[d.prop];
      if (!values) return [d.id];
      return d.from !== undefined &&
        values.length > 0 &&
        !values.includes(d.from)
        ? [d.id]
        : [];
    });
    expect(missing).toEqual([]);
  });
});

// 결정은 맵이 비워 둔 곳만 채운다. 맵이 이미 정한 곳(auto, manual)에 결정을 넣으면 실패한다
it("디자이너 결정이 맵과 겹치지 않는다", () => {
  const overlaps = componentDecisions.flatMap((d) => {
    const entry = componentMap.components[d.component];
    if (!entry || !("props" in entry)) return [d.id];
    const p = entry.props[d.prop];
    if (!p) return [];
    if ("manual" in p || !p.values) return [d.id];
    const mapped =
      d.from === undefined
        ? Object.keys(p.values).length > 0
        : d.from in p.values;
    return mapped ? [d.id] : [];
  });
  expect(overlaps).toEqual([]);
});

describe("v2 대상이 @sopt-mds/ui 타입을 통과한다", () => {
  // @sopt-mds/ui 폴더 안의 가상 파일로 검사해서 ui의 tsconfig와 react 타입을 그대로 쓴다
  const uiDir = dirname(
    createRequire(import.meta.url).resolve("@sopt-mds/ui/package.json"),
  );
  const FILE = join(uiDir, "__codemod_check__.tsx");

  const checks: { label: string; code: string }[] = [];
  const v2Names = new Set<string>();
  const target = (
    component: string,
    to: PropTarget,
    element: boolean | undefined,
    label: string,
  ) => {
    if (!to || to === "keep-v1") return;
    const P = `React.ComponentProps<typeof ${component}>`;
    checks.push({
      label,
      code: `const _k${checks.length}: keyof ${P} = ${JSON.stringify(to.prop)};`,
    });
    if (to.value !== undefined) {
      checks.push({
        label,
        code: `const _v${checks.length}: ${P}[${JSON.stringify(to.prop)}] = ${JSON.stringify(to.value)};`,
      });
    }
    if (element) {
      checks.push({
        label,
        code: `const _e${checks.length}: ${P}[${JSON.stringify(to.prop)}] = null as unknown as React.ReactElement;`,
      });
    }
  };

  for (const [name, entry] of entries) {
    if (!("props" in entry)) continue;
    const v2 = entry.to ?? name;
    v2Names.add(v2);
    for (const [prop, p] of Object.entries(entry.props)) {
      if ("manual" in p) continue;
      const to = p.to ?? prop;
      if (!p.values) target(v2, { prop: to }, p.element, `${name}.${prop}`);
      for (const [add, value] of Object.entries(p.add ?? {})) {
        const P = `React.ComponentProps<typeof ${v2}>`;
        checks.push({
          label: `${name}.${prop} add ${add}`,
          code: `const _a${checks.length}: ${P}[${JSON.stringify(add)}] = ${JSON.stringify(value)};`,
        });
      }
      for (const [from, value] of Object.entries(p.values ?? {})) {
        target(v2, { prop: to, value }, false, `${name}.${prop}=${from}`);
      }
    }
    for (const [prop, value] of Object.entries(entry.v2Defaults ?? {})) {
      target(v2, { prop, value }, false, `${name} v2Defaults.${prop}`);
    }
  }
  for (const d of componentDecisions) {
    const entry = componentMap.components[d.component];
    if (entry && "props" in entry)
      target(entry.to ?? d.component, d.to, false, d.id);
  }

  const lines = [
    `import type * as React from "react";`,
    `import { ${[...v2Names].sort().join(", ")} } from "./src";`,
    ...checks.map((c) => c.code),
  ];

  it("진단이 없다", () => {
    const config = ts.getParsedCommandLineOfConfigFile(
      join(uiDir, "tsconfig.json"),
      {},
      {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: (d) => {
          throw new Error(ts.flattenDiagnosticMessageText(d.messageText, "\n"));
        },
      },
    );
    if (!config) throw new Error("ui tsconfig를 읽지 못함");
    const options = { ...config.options, noEmit: true, noUnusedLocals: false };
    const host = ts.createCompilerHost(options);
    const source = lines.join("\n");
    const program = ts.createProgram([FILE], options, {
      ...host,
      fileExists: (f) => f === FILE || host.fileExists(f),
      readFile: (f) => (f === FILE ? source : host.readFile(f)),
      getSourceFile: (f, v, ...rest) =>
        f === FILE
          ? ts.createSourceFile(f, source, v)
          : host.getSourceFile(f, v, ...rest),
    });
    const sf = program.getSourceFile(FILE);
    if (!sf) throw new Error("가상 파일을 만들지 못함");
    const errors = [
      ...program.getSyntacticDiagnostics(sf),
      ...program.getSemanticDiagnostics(sf),
    ].map((d) => {
      const line =
        d.start === undefined
          ? -1
          : sf.getLineAndCharacterOfPosition(d.start).line;
      const label = line >= 2 ? checks[line - 2]?.label : "import";
      return `${label}: ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`;
    });
    expect(errors).toEqual([]);
  }, 60_000);
});

// 리뷰용 표: v1 export, prop, 값마다 무엇이 되는지. 맵이나 결정을 바꾸면 이 표의 diff로 리뷰한다
it("판정 표", async () => {
  const show = (to: PropTarget) =>
    to === null
      ? "(지움)"
      : to === "keep-v1"
        ? "(v1 유지)"
        : to.value === undefined
          ? to.prop
          : `${to.prop}=${to.value}`;
  const cell = (r: PropLookup) => {
    if (r.status === "auto")
      return `auto       ${show(r.to)}${r.element ? " (요소로 감쌈)" : ""}${r.when ? ` (${r.when}일 때만)` : ""}${r.add ? ` (+${Object.keys(r.add).join(", ")})` : ""}`;
    if (r.status === "decided")
      return `decided    ${show(r.to)} [${r.decisionId} ${r.value}]`;
    if (r.status === "manual")
      return `manual     ${r.reason}${r.note ? `  ${r.note}` : ""}`;
    return "undecided";
  };
  const rows: string[] = [];
  for (const [name, exp] of Object.entries(v1)) {
    const c = lookupComponent(name);
    if (c.status !== "auto") {
      rows.push(
        c.status === "manual"
          ? `${name}  manual  ${c.reason}${c.note ? `  ${c.note}` : ""}`
          : c.status === "keep"
            ? `${name}  keep  ${c.note ?? ""}`.trimEnd()
            : `${name}  undecided  v2 대응 컴포넌트 없음`,
      );
      continue;
    }
    rows.push(name === c.to ? name : `${name} → ${c.to}`);
    const defaults = new Map(v1Defaults(name).map((d) => [d.prop, d.value]));
    for (const [prop, values] of Object.entries(exp.props ?? {})) {
      // 숫자처럼 값 목록이 없는 prop도 v1 기본값은 따로 판정한다
      const def = defaults.get(prop);
      for (const value of values.length
        ? values
        : [...(def === undefined ? [] : [def]), undefined]) {
        const r = lookupProp(name, prop, value);
        const isDefault = value !== undefined && defaults.get(prop) === value;
        // prop을 생략한 요소도 v1 기본값으로 판정한다
        const note = !isDefault
          ? ""
          : r.status === "undecided" || r.status === "manual"
            ? "  (v1 기본값: 생략한 요소도 해당)"
            : "to" in r && r.to === null
              ? "  (v1 기본값: 지우는 prop이라 생략한 요소는 그대로)"
              : "to" in r && isV2Default(name, r.to)
                ? "  (v1 기본값: v2 기본값과 같아 생략한 요소는 그대로)"
                : "  (v1 기본값: 생략한 요소에도 prop을 씀)";
        const key = value === undefined ? prop : `${prop}=${value}`;
        rows.push(`  ${key.padEnd(22)} ${cell(r)}${note}`);
      }
    }
    for (const member of exp.members ?? [])
      rows.push(`  .${member.padEnd(21)} manual     compound`);
  }
  await expect(`${rows.join("\n")}\n`).toMatchFileSnapshot(
    "__snapshots__/component-table.txt",
  );
});

describe("decisions.json component 스키마", () => {
  const base = {
    id: "x-a",
    source: "Q1",
    kind: "prop",
    component: "Button",
    prop: "theme",
    to: { prop: "variant", value: "secondary" },
    value: "changed",
  };
  const parse = (component: unknown[]) =>
    decisionsSchema.safeParse({ ...decisionsJson, component }).success;

  it("올바른 결정은 통과한다", () => {
    expect(
      parse([
        { ...base, from: "white" },
        { ...base, id: "x-b", prop: "rounded", to: null },
        { ...base, id: "x-c", prop: "variant", to: "keep-v1" },
      ]),
    ).toBe(true);
  });
  it("같은 조건이 둘이면 실패한다", () => {
    expect(
      parse([
        { ...base, from: "white" },
        { ...base, id: "x-b", from: "white" },
      ]),
    ).toBe(false);
  });
  it("값 결정과 prop 전체 결정이 겹치면 실패한다", () => {
    expect(
      parse([
        { ...base, from: "white" },
        { ...base, id: "x-b" },
      ]),
    ).toBe(false);
  });
});
