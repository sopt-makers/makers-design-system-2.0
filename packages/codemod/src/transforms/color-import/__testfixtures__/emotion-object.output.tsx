import { css } from "@emotion/react";
import { colors } from "@sopt-makers/colors";

const key = "gray10";

export const button = css({
  color: colors.fg.neutral.bold,
  caretColor: colors.fg.neutral.subtle,
  backgroundColor: colors.bg.secondary.default,
  border: `1px solid ${colors.stroke.neutral.subtle}`,
  "&:hover": {
    backgroundColor: colors.bg.neutral.defaultHover,
  },
  "&:disabled": {
    color: colors.fg.neutral.ghostDisabled,
  },
  "&:active": {
    backgroundColor: colors.blue400,
  },
  outlineColor: colors[key],
});
