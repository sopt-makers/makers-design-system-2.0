// @ts-nocheck
import { css } from "@emotion/react";
import { colors } from "@sopt-makers/colors";
import { colors as mdsColors } from "@sopt-mds/design-tokens";

const key = "gray10";

export const button = css({
  color: mdsColors.fg.neutral.bold,
  caretColor: mdsColors.fg.neutral.subtle,
  backgroundColor: mdsColors.bg.secondary.default,
  border: `1px solid ${mdsColors.stroke.neutral.subtle}`,
  "&:hover": {
    backgroundColor: mdsColors.bg.neutral.defaultHover,
  },
  "&:disabled": {
    color: mdsColors.fg.neutral.ghostDisabled,
  },
  "&:active": {
    backgroundColor: colors.blue400,
  },
  outlineColor: colors[key],
});
