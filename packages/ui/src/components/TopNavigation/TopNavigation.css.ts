import { colors, radius, spacing, typography } from "@sopt-mds/design-tokens";
import { globalStyle, style } from "@vanilla-extract/css";

const MD = "(min-width: 768px)";
const SM = "not all and (min-width: 768px)";

const focusVisibleStyle = {
  outline: `2px solid ${colors.stroke.neutral.defaultFocused}`,
  outlineOffset: "2px",
};

const buttonReset = {
  margin: 0,
  border: "none",
  background: "none",
  appearance: "none",
  cursor: "pointer",
  fontFamily: "inherit",
  color: "inherit",
} as const;

export const base = style({
  display: "flex",
  alignItems: "center",
  boxSizing: "border-box",
  width: "100%",
  height: "56px",
  paddingBlock: spacing.s4,
  paddingInline: spacing.s12,
  backgroundColor: colors.bg.layer.basement,
  color: colors.fg.neutral.bold,
  "@media": {
    [MD]: { height: "64px" },
  },
});

// 로고 옆 요소(children)가 있으면 붙고, md에서만 left 구성으로 바뀜
export const leftLayout = style({
  "@media": {
    [MD]: { paddingInline: spacing.s20 },
  },
});

export const menuButton = style({
  ...buttonReset,
  display: "flex",
  flexShrink: 0,
  alignItems: "center",
  padding: spacing.s8,
  selectors: {
    "&:focus-visible": focusVisibleStyle,
  },
  "@media": {
    [MD]: {
      selectors: { [`${leftLayout} &`]: { display: "none" } },
    },
  },
});

export const titleSlot = style({
  display: "flex",
  flex: "1 0 0",
  alignItems: "center",
  justifyContent: "center",
  minWidth: "1px",
  height: "100%",
  overflow: "hidden",
  "@media": {
    [MD]: {
      selectors: {
        [`${leftLayout} &`]: { justifyContent: "flex-start", gap: spacing.s40 },
      },
    },
  },
});

export const logo = style({
  display: "flex",
  flexShrink: 0,
});

// sm은 로고 단독
globalStyle(`${titleSlot} > :not(${logo})`, {
  "@media": {
    [SM]: { display: "none" },
  },
});

// 넘치는 지점의 메뉴에 말줄임이 붙도록 한 줄 인라인 흐름으로 배치
export const menu = style({
  ...typography.title5,
  minWidth: 0,
  padding: spacing.s4,
  margin: `calc(-1 * ${spacing.s4})`,
  overflow: "hidden",
  whiteSpace: "nowrap",
  textOverflow: ["ellipsis", '"..."'],
  color: colors.fg.neutral.subtle,
});

export const menuItem = style({
  color: "inherit",
  textDecoration: "none",
  selectors: {
    "&:not(:first-child)": { marginInlineStart: spacing.s16 },
    '&[aria-current="page"]': { color: colors.fg.neutral.bold },
    "&:focus-visible": focusVisibleStyle,
  },
});

export const menuDivider = style({
  display: "inline-block",
  verticalAlign: "top",
  width: "1px",
  height: "17px",
  marginTop: "3.5px",
  marginInlineStart: `calc(${spacing.s16} - 0.5px)`,
  marginInlineEnd: "-0.5px",
  borderRadius: radius.full,
  backgroundColor: colors.stroke.neutral.default,
});

export const rightSlot = style({
  display: "flex",
  flexShrink: 0,
  alignItems: "center",
  width: "40px",
  height: "100%",
  "@media": {
    [MD]: {
      selectors: { [`${leftLayout} &`]: { width: "112px" } },
    },
  },
});

// 기본은 아바타만, md left에서는 아바타 + 이름 버튼
export const profileButton = style({
  ...buttonReset,
  display: "flex",
  alignItems: "center",
  padding: 0,
  borderRadius: radius.full,
  selectors: {
    "&:focus-visible": focusVisibleStyle,
  },
  "@media": {
    [MD]: {
      selectors: {
        [`${leftLayout} &`]: {
          boxSizing: "border-box",
          width: "112px",
          height: "38px",
          paddingLeft: spacing.s4,
          paddingRight: spacing.s8,
          backgroundColor: colors.bg.layer.default,
        },
      },
    },
  },
});

export const profileName = style({
  display: "none",
  width: "64px",
  overflow: "hidden",
  textAlign: "center",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  ...typography.label3,
  "@media": {
    [MD]: {
      selectors: { [`${leftLayout} &`]: { display: "block" } },
    },
  },
});
