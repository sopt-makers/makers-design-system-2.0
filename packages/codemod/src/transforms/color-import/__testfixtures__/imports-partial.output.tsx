// @ts-nocheck
import { colors } from '@sopt-makers/colors';
import { styled } from 'stitches.config';
import { colors as mdsColors } from '@sopt-mds/design-tokens';

export const Row = styled('div', {
  color: mdsColors.fg.neutral.bold,
  backgroundColor: colors.orangeAlpha100,
  borderColor: mdsColors.stroke.neutral.ghost,
});
