// @ts-nocheck
import { colors as c, palette } from "@sopt-makers/colors";
import { spacing } from "@sopt-mds/design-tokens";
import { styled } from "stitches.config";

export const Row = styled("div", {
  padding: spacing[8],
  color: c.gray10,
});

export const p = palette;
