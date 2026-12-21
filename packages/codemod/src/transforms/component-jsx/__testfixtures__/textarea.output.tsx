// @ts-nocheck
import { TextArea } from '@sopt-makers/ui';
import { TextArea as MdsTextArea } from '@sopt-mds/ui';

const MESSAGE = '내용을 입력해 주세요';

export const Answer = ({ over, value }: { over: boolean; value: string }) => (
  <div>
    <MdsTextArea value={value} error={over} helperText={over ? '500자까지 쓸 수 있어요' : undefined} maxLength={500} showCount />
    <MdsTextArea value={value} error helperText={MESSAGE} />
    <MdsTextArea value={value} />
    {/* isError 없는 errorMessage는 v1에서 보이지 않던 값이라 그대로 둔다 */}
    <TextArea value={value} errorMessage={MESSAGE} />
    {/* 130이 아닌 maxHeight는 높이 스타일로 직접 옮긴다 */}
    <TextArea value={value} maxHeight={52} />
  </div>
);
