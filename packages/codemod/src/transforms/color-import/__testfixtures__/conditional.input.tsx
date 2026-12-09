// @ts-nocheck
import styled from "@emotion/styled";
import { colors } from "@sopt-makers/colors";

export const Tab = styled.button`
  color: ${({ active }) => (active ? colors.gray10 : colors.gray500)};
  background-color: ${({ selected }) => selected && colors.gray700};
  border-color: ${(p) => p.color ?? colors.gray600};
  ${colors.gray10 ? "a" : "b"};
`;

export const style = {
  color: isLiked ? colors.gray10 : "none",
};

export const Icon = ({ on }) => <Text color={on ? colors.gray10 : colors.gray400} />;
