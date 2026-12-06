import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { colors } from "@sopt-makers/colors";

export const Title = styled.h1`
  color: ${colors.fg.neutral.bold};
  border-bottom: 1px solid ${colors.stroke.neutral.default};
  background: linear-gradient(180deg, ${colors.bg.layer.default} 0%, transparent 100%);
  &:hover {
    background-color: ${colors.bg.neutral.subtleHover};
  }
`;

export const box = css`
  color: ${colors.fg.neutral.subtle};
  background-color: ${colors.orangeAlpha100};
  box-shadow: 0 0 4px ${colors.gray800};
  color: ${(p: { on: boolean }) => (p.on ? colors.gray10 : colors.gray500)};
`;
