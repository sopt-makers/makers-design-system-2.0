// @ts-nocheck
import { colors } from "@sopt-makers/colors";
import { styled } from "stitches.config";

export const Banner = styled("button", {
  backgroundColor: colors.blue400,
  border: `1px solid ${colors.blue600}`,
  "&&:hover": {
    backgroundColor: colors.blue500,
    color: "$white",
  },
  "&&:active": {
    backgroundColor: colors.blue600,
  },
  variants: {
    tone: {
      dim: { backgroundColor: colors.grayAlpha800 },
      faint: { backgroundColor: colors.grayAlpha100 },
    },
  },
});

export const Text = () => (
  <p style={{ color: colors.success, display: "inline" }}>
    <span style={{ color: colors.gray500 }} />
    <Icon color={colors.gray10} />
  </p>
);

declare const Icon: (props: { color: string }) => null;
