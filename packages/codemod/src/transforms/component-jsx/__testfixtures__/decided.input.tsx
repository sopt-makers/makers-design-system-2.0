// @ts-nocheck
import { Button, Callout, Tag } from '@sopt-makers/ui';

export const Decided = () => (
  <div>
    <Button theme='black' rounded='lg' variant='outlined'>
      취소
    </Button>
    <Button theme='red'>삭제</Button>
    <Tag type='line' size='lg'>
      새 글
    </Tag>
    <Callout type='warning'>주의</Callout>
  </div>
);
