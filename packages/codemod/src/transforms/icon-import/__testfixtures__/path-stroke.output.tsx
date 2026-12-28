// @ts-nocheck
import { colors } from "@sopt-mds/design-tokens";
import { IconInfoCircleOutlined } from "@sopt-mds/icons";
import { styled } from "stitches.config";

export const InfoIcon = styled(IconInfoCircleOutlined, {
  width: 16,
  border: colors.stroke.neutral.default,
  "& path": { stroke: "$gray100" },
});
