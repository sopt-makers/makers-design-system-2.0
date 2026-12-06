import { colors } from "@sopt-makers/colors";
import { styled } from "stitches.config";

export const Banner = styled("button", {
  backgroundColor: colors.bg.secondary.default,
  border: `1px solid ${colors.blue600}`,
  "&&:hover": {
    backgroundColor: colors.bg.secondary.defaultHover,
    color: "$white",
  },
  "&&:active": {
    backgroundColor: colors.bg.secondary.defaultPressed,
  },
  variants: {
    tone: {
      dim: { backgroundColor: colors.bg.dim.default },
      faint: { backgroundColor: colors.grayAlpha100 },
    },
  },
});

export const Text = () => (
  <p style={{ color: colors.fg.secondary.default, display: "inline" }}>
    <span style={{ color: colors.fg.neutral.ghost }} />
    <Icon color={colors.gray10} />
  </p>
);

declare const Icon: (props: { color: string }) => null;
