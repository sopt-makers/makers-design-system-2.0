// @ts-nocheck
import { TextArea } from '@sopt-makers/ui';

const MESSAGE = '내용을 입력해 주세요';

export const Answer = ({ over, value }: { over: boolean; value: string }) => (
  <div>
    <TextArea value={value} isError={over} errorMessage='500자까지 쓸 수 있어요' maxLength={500} />
    <TextArea value={value} isError errorMessage={MESSAGE} />
    <TextArea value={value} maxHeight={130} />
    {/* isError 없는 errorMessage는 v1에서 보이지 않던 값이라 그대로 둔다 */}
    <TextArea value={value} errorMessage={MESSAGE} />
    {/* 130이 아닌 maxHeight는 높이 스타일로 직접 옮긴다 */}
    <TextArea value={value} maxHeight={52} />
  </div>
);
