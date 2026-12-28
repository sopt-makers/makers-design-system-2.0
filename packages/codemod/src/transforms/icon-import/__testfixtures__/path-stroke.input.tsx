// @ts-nocheck
import { colors } from "@sopt-mds/design-tokens";
import { IconInfoCircle } from "@sopt-makers/icons";
import { styled } from "stitches.config";

export const InfoIcon = styled(IconInfoCircle, {
  width: 16,
  border: colors.stroke.neutral.default,
  "& path": { stroke: "$gray100" },
});
