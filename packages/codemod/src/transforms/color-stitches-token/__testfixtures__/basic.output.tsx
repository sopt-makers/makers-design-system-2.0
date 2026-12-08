// @ts-nocheck
import { styled } from "stitches.config";
import { colors } from "@sopt-mds/design-tokens";

export const Card = styled("div", {
  color: colors.fg.neutral.bold,
  backgroundColor: colors.bg.neutral.ghost,
  borderColor: colors.stroke.neutral.default,
  "& > p": {
    color: colors.fg.neutral.subtle,
  },
  boxShadow: "4px 4px 40px $gray800",
});

export const Label = styled("span", {
  color: colors.fg.neutral.bold,
  background: "$black60_trans",
  backgroundColor: "$orangeAlpha100",
  padding: "$4 $8",
});

export const Scoped = styled("div", {
  color: "$$gray10",
  borderColor: "$colors$gray600",
});
