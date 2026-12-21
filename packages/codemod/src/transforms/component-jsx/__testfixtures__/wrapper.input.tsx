// @ts-nocheck
import styled from '@emotion/styled';
import { Button, Tag } from '@sopt-makers/ui';

// 래퍼를 쓰는 요소가 모두 바뀔 수 있으면 styled() 인자와 요소를 함께 바꾼다
export const Wrapped = ({ size }: { size: 'sm' | 'md' }) => (
  <div>
    <Wide size='lg' theme='black'>
      취소
    </Wide>
    <Wide size='lg'>확인</Wide>
    {/* 하나라도 막히면 래퍼 전체를 그대로 둔다 */}
    <Pill type='line'>새 글</Pill>
    <Pill size={size}>식</Pill>
  </div>
);

const Wide = styled(Button)`
  width: 100%;
`;

// stitches 모양도 같다
const Pill = styled(Tag, {
  borderRadius: '999px',
});
