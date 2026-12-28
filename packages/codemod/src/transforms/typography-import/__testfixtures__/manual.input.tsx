// @ts-nocheck
import { fontsObject } from "@sopt-makers/fonts";
import { styled } from "stitches.config";

export const pick = (key: string) => fontsObject[key];
export const all = fontsObject;

export const A = styled("p", { ...fontsObject.HEADING_1_48_B });
export const B = styled("p", { ...fontsObject.NOPE });
export const C = (fontsObject: Record<string, object>) => ({ ...fontsObject.TITLE_6_16_SB });
