// @ts-nocheck
import { css } from "@emotion/react";
import { colors } from "@sopt-makers/colors";

const key = "gray10";

export const button = css({
  color: colors.gray10,
  caretColor: colors.gray400,
  backgroundColor: colors.success,
  border: `1px solid ${colors.gray700}`,
  "&:hover": {
    backgroundColor: colors.gray500,
  },
  "&:disabled": {
    color: colors.gray700,
  },
  "&:active": {
    backgroundColor: colors.blue400,
  },
  outlineColor: colors[key],
});
