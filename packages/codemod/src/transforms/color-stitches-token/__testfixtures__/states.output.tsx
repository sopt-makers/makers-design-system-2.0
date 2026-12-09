// @ts-nocheck
import { styled } from "stitches.config";
import { colors } from "@sopt-mds/design-tokens";

export const Button = styled("button", {
  backgroundColor: colors.bg.neutral.default,
  "&:hover": {
    backgroundColor: colors.bg.neutral.subtleHover,
  },
  "&&:active": {
    backgroundColor: colors.bg.neutral.defaultPressed,
    color: "$white",
  },
  "&:disabled": {
    backgroundColor: colors.bg.neutral.defaultDisabled,
    color: colors.fg.neutral.defaultDisabled,
  },
  "&:focus-visible": {
    outlineColor: colors.stroke.neutral.defaultFocused,
  },
  "&:not(:disabled):hover": {
    color: "$gray10",
  },
  variants: {
    size: {
      small: {
        "&:hover": { backgroundColor: "$gray800" },
      },
    },
  },
});
