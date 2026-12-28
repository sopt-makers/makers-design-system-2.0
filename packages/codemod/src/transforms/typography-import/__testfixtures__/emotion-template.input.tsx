// @ts-nocheck
import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { colors } from "@sopt-mds/design-tokens";
import { fontBase, fonts } from "@sopt-makers/fonts";

export const base = css`
  ${fontBase}
  ${fonts.BODY_16_R}
`;

export const Title = styled.h1<{ wide: boolean }>`
  ${fonts.TITLE_24_SB};
  color: ${colors.fg.neutral.bold};
  margin: ${({ wide }) => (wide ? 0 : 4)}px;

  @media (max-width: 768px) {
    ${fonts.BODY_14_M}
  }
`;

export const Card = styled(Title)`
  ${fonts.HEADING_28_B};
`;

export const Broken = styled.p`
  font: ${fonts.LABEL_14_SB};
`;

export const text = `${fonts.LABEL_14_SB}`;

export const App = () => <Text mb={fonts.LABEL_14_SB} />;
