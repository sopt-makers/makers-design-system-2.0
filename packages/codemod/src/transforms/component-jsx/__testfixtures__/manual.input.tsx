// @ts-nocheck
import styled from '@emotion/styled';
import { Button, Dialog, useToast } from '@sopt-makers/ui';
import type { ComponentProps } from 'react';

// 훅, 하위 컴포넌트, JSX 밖 참조는 바꾸지 않는다
export const Manual = (props: ComponentProps<typeof Button>) => {
  const { open } = useToast();
  return (
    <Dialog isOpen onClose={() => open({ content: '닫힘' })}>
      <Dialog.Title>제목</Dialog.Title>
      <Dialog.Footer>
        <Wide {...props} />
      </Dialog.Footer>
    </Dialog>
  );
};

const Wide = styled(Button)`
  width: 100%;
`;
