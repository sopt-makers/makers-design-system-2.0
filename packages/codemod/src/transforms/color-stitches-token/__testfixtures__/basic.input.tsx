// @ts-nocheck
import { styled } from "stitches.config";

export const Card = styled("div", {
  color: "$gray10",
  backgroundColor: "$gray800",
  borderColor: "$gray600",
  "& > p": {
    color: "$gray400",
  },
  boxShadow: "4px 4px 40px $gray800",
});

export const Label = styled("span", {
  color: "$white",
  background: "$black60_trans",
  backgroundColor: "$orangeAlpha100",
  padding: "$4 $8",
});

export const Scoped = styled("div", {
  color: "$$gray10",
  borderColor: "$colors$gray600",
});
