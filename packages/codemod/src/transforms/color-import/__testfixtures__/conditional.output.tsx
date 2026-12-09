// @ts-nocheck
import styled from "@emotion/styled";
import { colors } from "@sopt-makers/colors";
import { colors as mdsColors } from "@sopt-mds/design-tokens";

export const Tab = styled.button`
  color: ${({ active }) => (active ? mdsColors.fg.neutral.bold : mdsColors.fg.neutral.ghost)};
  background-color: ${({ selected }) => selected && mdsColors.bg.neutral.subtle};
  border-color: ${(p) => p.color ?? mdsColors.stroke.neutral.default};
  ${colors.gray10 ? "a" : "b"};
`;

export const style = {
  color: isLiked ? mdsColors.fg.neutral.bold : "none",
};

export const Icon = ({ on }) => <Text color={on ? colors.gray10 : colors.gray400} />;
