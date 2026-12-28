// @ts-nocheck
import { colors } from "@sopt-makers/colors";
import Text from "@/components/common/Text";
import { Text as OtherText } from "./Text";
import { colors as mdsColors } from "@sopt-mds/design-tokens";

export const A = ({ on }: { on: boolean }) => (
  <>
    <Text color={mdsColors.fg.neutral.bold}>같은 값</Text>
    <Text color={on ? mdsColors.fg.neutral.bold : mdsColors.fg.neutral.subtle}>조건</Text>
    <Text color={colors.gray600}>디자이너에게 물어볼 색</Text>
    <Text mobileColor={colors.gray10}>다른 prop</Text>
    <OtherText color={colors.gray10}>다른 Text</OtherText>
  </>
);
