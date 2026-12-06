// @ts-nocheck
import { colors } from '@sopt-makers/colors';
import { spacing, colors as tokens } from '@sopt-mds/design-tokens';
import { styled } from 'stitches.config';

export const Row = styled('div', {
  padding: spacing[8],
  color: colors.gray10,
  backgroundColor: tokens.bg.layer.default,
});
