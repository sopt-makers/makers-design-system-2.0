import { describe, expect, it } from "vitest";
import {
  buildTokenMap,
  normalizeColor,
  renderTokenMap,
  stateOf,
} from "../src/maps/build.ts";

describe("normalizeColor", () => {
  it.each([
    ["#fcfcfc", "#FCFCFC"],
    ["#FFF", "#FFFFFF"],
    ["rgba(15, 16, 18, 0.8)", "rgba(15,16,18,0.8)"],
    ["rgba(15,16,18,1)", "#0F1012"],
    ["rgb(255 255 255)", "#FFFFFF"],
    ["#0F101280", "rgba(15,16,18,0.502)"],
  ])("%s → %s", (input, output) => {
    expect(normalizeColor(input)).toBe(output);
  });

  it("읽지 못하는 값은 던진다", () => {
    expect(() => normalizeColor("red")).toThrow();
  });
});

describe("stateOf", () => {
  it.each([
    ["inverseHover", "hover"],
    ["ghost", "default"],
  ])("%s → %s", (key, state) => {
    expect(stateOf(key)).toBe(state);
  });

  // v2에 새 상태 이름이 생기면 바로 실패한다
  it("v2 semantic 색 토큰의 상태가 모두 알려진 상태다", () => {
    const { v2 } = buildTokenMap().color;
    expect(v2).toHaveLength(66);
    const known = ["default", "hover", "pressed", "disabled", "focused"];
    expect(v2.filter((t) => !known.includes(t.state))).toEqual([]);
    expect(
      v2.filter(
        (t) =>
          t.state === "default" &&
          /(Hover|Pressed|Disabled|Focused|Active|Selected)/.test(t.token),
      ),
    ).toEqual([]);
  });
});

// 다시 생성한 결과가 커밋된 파일과 같아야 한다. 갱신: pnpm --filter @sopt-mds/codemod maps:update
describe("생성 파일", () => {
  it("token-map.json", async () => {
    await expect(renderTokenMap()).toMatchFileSnapshot(
      "../src/maps/token-map.json",
    );
  });
});

// 진혁이 준 v1 별칭 그룹. 다르면 목록이나 생성기를 맞추지 말고 실제 그룹을 보고한다.
const EXPECTED_ALIASES = [
  ["blue400", "success"],
  ["green400", "information"],
  ["orange400", "secondary"],
  ["red400", "error"],
  ["yellow400", "attention"],
  ["background", "gray950"],
  ["backgroundDimmed", "grayAlpha800"],
];

it("값으로 묶은 v1 별칭 그룹이 알려진 7개와 같다", () => {
  const sorted = (groups: string[][]) =>
    groups
      .map((g) => [...g].sort())
      .sort((a, b) => a.join().localeCompare(b.join()));
  expect(sorted(buildTokenMap().color.v1Aliases.map((a) => a.names))).toEqual(
    sorted(EXPECTED_ALIASES),
  );
});
