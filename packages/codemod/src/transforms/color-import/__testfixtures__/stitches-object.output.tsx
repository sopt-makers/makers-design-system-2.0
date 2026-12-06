// @ts-nocheck
import { colors } from "@sopt-makers/colors";
import { styled } from "stitches.config";
import { colors as mdsColors } from "@sopt-mds/design-tokens";

export const Banner = styled("button", {
  backgroundColor: mdsColors.bg.secondary.default,
  border: `1px solid ${colors.blue600}`,
  "&&:hover": {
    backgroundColor: mdsColors.bg.secondary.defaultHover,
    color: "$white",
  },
  "&&:active": {
    backgroundColor: mdsColors.bg.secondary.defaultPressed,
  },
  variants: {
    tone: {
      dim: { backgroundColor: mdsColors.bg.dim.default },
      faint: { backgroundColor: colors.grayAlpha100 },
    },
  },
});

export const Text = () => (
  <p style={{ color: mdsColors.fg.secondary.default, display: "inline" }}>
    <span style={{ color: mdsColors.fg.neutral.ghost }} />
    <Icon color={colors.gray10} />
  </p>
);

declare const Icon: (props: { color: string }) => null;
