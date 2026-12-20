// @ts-nocheck
import { styled } from "stitches.config";
import { colors } from "@sopt-mds/design-tokens";

export const Modal = styled("div", {
  borderBottom: `1px solid ${colors.stroke.neutral.subtle}`,
  border: "1px solid $blue600",
  borderTop: `1px solid ${colors.stroke.neutral.default}`,
  borderColor: `$gray200`,
  background: `linear-gradient(180deg, ${colors.bg.layer.default} 0%, ${colors.bg.neutral.ghost} 100%)`,
  outline: "2px solid $gray500",
});
