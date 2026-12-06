// @ts-nocheck
import { styled } from "stitches.config";

export const Button = styled("button", {
  backgroundColor: "$gray600",
  "&:hover": {
    backgroundColor: "$gray600",
  },
  "&&:active": {
    backgroundColor: "$gray500",
    color: "$white",
  },
  "&:disabled": {
    backgroundColor: "$gray800",
    color: "$gray500",
  },
  "&:focus-visible": {
    outlineColor: "$gray200",
  },
  "&:not(:disabled):hover": {
    color: "$gray10",
  },
  variants: {
    size: {
      small: {
        "&:hover": { backgroundColor: "$gray800" },
      },
    },
  },
});
