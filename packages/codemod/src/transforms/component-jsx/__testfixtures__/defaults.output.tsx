// @ts-nocheck
import { Chip, Radio, Tag, Toggle } from '@sopt-mds/ui';

// 생략한 prop은 v1 기본값으로 그려진다. v2 기본값과 다르면 prop을 써 준다
export const Defaults = () => (
  <div>
    <Toggle checked size='large' />
    <Tag size='small'>기본</Tag>
    <Chip size='small'>기본</Chip>
    <Radio label='기본' />
  </div>
);
