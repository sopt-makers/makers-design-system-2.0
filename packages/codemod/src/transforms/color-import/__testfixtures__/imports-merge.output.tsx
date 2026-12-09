// @ts-nocheck
import { palette } from "@sopt-makers/colors";
import { spacing, colors } from "@sopt-mds/design-tokens";
import { styled } from "stitches.config";

export const Row = styled("div", {
  padding: spacing[8],
  color: colors.fg.neutral.bold,
});

export const p = palette;
