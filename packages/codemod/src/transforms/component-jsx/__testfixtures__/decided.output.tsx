// @ts-nocheck
import { ActionButton, Callout, Tag } from '@sopt-mds/ui';

export const Decided = () => (
  <div>
    <ActionButton variant='secondary'>
      취소
    </ActionButton>
    <ActionButton variant='danger'>삭제</ActionButton>
    <Tag type='subtle' size='medium'>
      새 글
    </Tag>
    <Callout variant='danger'>주의</Callout>
  </div>
);
