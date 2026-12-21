// @ts-nocheck
import { IconChevronRight, IconPlus } from '@sopt-makers/icons';
import { Button, Chip } from '@sopt-makers/ui';

export const Addon = ({ open }: { open: boolean }) => (
  <div>
    <Button LeftIcon={IconPlus}>추가</Button>
    <Chip RightIcon={IconChevronRight}>더 보기</Chip>
    {/* 식별자가 아니면 요소로 감쌀 수 없어 그대로 둔다 */}
    <Button LeftIcon={open ? IconPlus : IconChevronRight}>토글</Button>
  </div>
);
