// @ts-nocheck
import { styled } from "stitches.config";

declare const Arrow: (props: {
  color?: string;
  disabledColor?: string;
}) => null;

export const Select = ({ open }: { open: boolean }) => (
  <Box css={{ background: open ? "$grayAlpha800" : "rgba(0, 0, 0, 0)" }}>
    <Arrow color="$gray200" />
  </Box>
);

export const ArrowButton = ({ disabledColor = "$gray600" }) => disabledColor;

const Box = styled("div", {
  fill: "$gray10",
  color: "$gray08",
  [`& .${"x"}`]: { color: "$gray10" },
});
