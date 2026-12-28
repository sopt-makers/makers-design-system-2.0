// @ts-nocheck
import { styled } from "stitches.config";
import { typography as mdsTypography } from "@sopt-mds/design-tokens";

export const Title = styled("h2", {
  ...mdsTypography.heading2,
  color: "$gray10",
  "@mobile": { ...mdsTypography.body1 },
});

export const Label = styled("span", { ...mdsTypography.body2 });

export const useStyle = (typography: string) => ({
  ...mdsTypography.label3,
  className: typography,
});
