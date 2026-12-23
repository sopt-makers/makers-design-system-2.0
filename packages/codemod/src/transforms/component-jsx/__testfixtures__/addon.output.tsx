// @ts-nocheck
import { IconChevronRight, IconPlus } from '@sopt-makers/icons';
import { Button } from '@sopt-makers/ui';
import { ActionButton, Chip } from '@sopt-mds/ui';

export const Addon = ({ open }: { open: boolean }) => (
  <div>
    <ActionButton leftAddon={<IconPlus />}>추가</ActionButton>
    <Chip rightAddon={<IconChevronRight />} size='small'>더 보기</Chip>
    {/* 식별자가 아니면 요소로 감쌀 수 없어 그대로 둔다 */}
    <Button LeftIcon={open ? IconPlus : IconChevronRight}>토글</Button>
  </div>
);
