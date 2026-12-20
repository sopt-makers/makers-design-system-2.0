// @ts-nocheck
import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { colors } from "@sopt-makers/colors";

export const Title = styled.h1`
  color: ${colors.gray10};
  border-bottom: 1px solid ${colors.gray600};
  background: linear-gradient(180deg, ${colors.gray900} 0%, transparent 100%);
  &:hover {
    background-color: ${colors.gray600};
  }
`;

export const box = css`
  color: ${colors.gray400};
  background-color: ${colors.orangeAlpha100};
  box-shadow: 0 0 4px ${colors.gray800};
  color: ${(p: { on: boolean }) => (p.on ? colors.gray10 : colors.gray500)};
`;
