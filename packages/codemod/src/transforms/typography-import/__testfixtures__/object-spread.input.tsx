// @ts-nocheck
import { fontsObject } from "@sopt-makers/fonts";
import { styled } from "stitches.config";

export const Title = styled("h2", {
  ...fontsObject.HEADING_4_24_B,
  color: "$gray10",
  "@mobile": { ...fontsObject.BODY_2_16_M },
});

export const Label = styled("span", { ...fontsObject.BODY_4_13_R });

export const useStyle = (typography: string) => ({
  ...fontsObject.LABEL_3_14_SB,
  className: typography,
});
