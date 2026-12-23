// @ts-nocheck
import styled from '@emotion/styled';
import { Tag } from '@sopt-makers/ui';
import { ActionButton } from '@sopt-mds/ui';

// 래퍼를 쓰는 요소가 모두 바뀔 수 있으면 styled() 인자와 요소를 함께 바꾼다
export const Wrapped = ({ size }: { size: 'sm' | 'md' }) => (
  <div>
    <Wide size='large' variant='secondary'>
      취소
    </Wide>
    <Wide size='large'>확인</Wide>
    {/* 래퍼에 직접 쓴 hover 색은 v2 스타일에 밀릴 수 있어 확인할 곳으로 올린다 */}
    <Hover size='small'>메시지</Hover>
    {/* 하나라도 막히면 래퍼 전체를 그대로 둔다 */}
    <Pill type='line'>새 글</Pill>
    <Pill size={size}>식</Pill>
  </div>
);

const Wide = styled(ActionButton)`
  width: 100%;
`;

const Hover = styled(ActionButton)`
  &:hover {
    background-color: gray;
  }
`;

// stitches 모양도 같다
const Pill = styled(Tag, {
  borderRadius: '999px',
});
