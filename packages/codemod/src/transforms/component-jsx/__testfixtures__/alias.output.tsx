// @ts-nocheck
import { Tag } from '@sopt-makers/ui';
import { Tag as MdsTag } from '@sopt-mds/ui';

// 바뀌는 Tag와 남는 Tag가 섞이면 v2를 별칭으로 가져온다
export const Tags = (props: { children: string }) => (
  <div>
    <MdsTag size='medium'>바뀜</MdsTag>
    <Tag {...props} />
  </div>
);
