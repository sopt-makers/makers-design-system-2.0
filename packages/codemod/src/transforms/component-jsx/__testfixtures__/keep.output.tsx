// @ts-nocheck
import { Button as LocalButton } from '@/components/Button';
import type { TagProps } from '@sopt-makers/ui';
import { Button, Skeleton } from '@sopt-makers/ui';

// 바뀌면 안 되는 것: spread, 값별로 바꾸는 prop의 식, 다른 라이브러리의 Button, v1 유지(Skeleton)
export const Keep = ({ theme, rest }: { theme: 'white' | 'black'; rest: object; tag?: TagProps }) => (
  <div>
    <Button {...rest}>스프레드</Button>
    <Button theme={theme}>식</Button>
    <LocalButton theme='black'>다른 버튼</LocalButton>
    <Skeleton />
  </div>
);
