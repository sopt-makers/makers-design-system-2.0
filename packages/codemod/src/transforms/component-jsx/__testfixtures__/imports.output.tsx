// @ts-nocheck
// 파일 머리 주석은 남는다
import { Avatar, ActionButton, Toggle } from '@sopt-mds/ui';
import { useState } from 'react';

export const Imports = () => {
  const [on, setOn] = useState(false);

  return (
    <div>
      <Avatar />

      <Toggle checked={on} onChange={() => setOn(!on)} size='large' />
      <ActionButton size='medium'>확인</ActionButton>
    </div>
  );
};
