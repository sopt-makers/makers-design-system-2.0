// @ts-nocheck
import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { colors } from "@sopt-makers/colors";
import { colors as mdsColors } from "@sopt-mds/design-tokens";

export const Title = styled.h1`
  color: ${mdsColors.fg.neutral.bold};
  border-bottom: 1px solid ${mdsColors.stroke.neutral.default};
  background: linear-gradient(180deg, ${mdsColors.bg.layer.default} 0%, transparent 100%);
  &:hover {
    background-color: ${mdsColors.bg.neutral.subtleHover};
  }
`;

export const box = css`
  color: ${mdsColors.fg.neutral.subtle};
  background-color: ${colors.orangeAlpha100};
  box-shadow: 0 0 4px ${colors.gray800};
  color: ${(p: { on: boolean }) => (p.on ? mdsColors.fg.neutral.bold : mdsColors.fg.neutral.ghost)};
`;
