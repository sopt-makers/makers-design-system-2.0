// @ts-nocheck
import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { colors, typography } from "@sopt-mds/design-tokens";
import { fontBase, fonts } from "@sopt-makers/fonts";

export const base = css`
  ${fontBase}
  ${typography.body1}
`;

export const Title = styled.h1<{ wide: boolean }>`
  ${typography.title2};
  color: ${colors.fg.neutral.bold};
  margin: ${({ wide }) => (wide ? 0 : 4)}px;

  @media (max-width: 768px) {
    ${typography.body2}
  }
`;

export const Card = styled(Title)`
  ${typography.title1};
`;

export const Broken = styled.p`
  font: ${fonts.LABEL_14_SB};
`;

export const text = `${fonts.LABEL_14_SB}`;

export const App = () => <Text mb={fonts.LABEL_14_SB} />;
