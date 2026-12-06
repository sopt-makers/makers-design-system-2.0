// @ts-nocheck
import { spacing, colors as tokens } from '@sopt-mds/design-tokens';
import { styled } from 'stitches.config';

export const Row = styled('div', {
  padding: spacing[8],
  color: tokens.fg.neutral.bold,
  backgroundColor: tokens.bg.layer.default,
});
