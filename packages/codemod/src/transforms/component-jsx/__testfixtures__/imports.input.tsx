// @ts-nocheck
// 파일 머리 주석은 남는다
import { Button, Toggle } from '@sopt-makers/ui';
import { Avatar } from '@sopt-mds/ui';
import { useState } from 'react';

export const Imports = () => {
  const [on, setOn] = useState(false);

  return (
    <div>
      <Avatar />

      <Toggle checked={on} onChange={() => setOn(!on)} />
      <Button size='md'>확인</Button>
    </div>
  );
};
