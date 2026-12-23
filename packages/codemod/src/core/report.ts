// 규칙이 파일마다 결과를 JSON 한 줄로 남긴다(ADR 001). 부모(run)가 MDS_LOG 경로를 넘긴다.
// 바꾼 곳이 없는 파일도 한 줄을 남겨야 부모가 처리한 파일 수를 대조할 수 있다.
import { appendFileSync } from "node:fs";
import type { Item } from "./site.ts";

export type FileRecord = {
  file: string;
  rule: string;
  items: Item[];
  /** v2에 대응이 없어 v1으로 두는 컴포넌트(component 명령). 비율에 넣지 않는다 */
  kept?: string[];
  error?: string;
};

export const record = (row: FileRecord): void => {
  const out = process.env.MDS_LOG;
  // 한 번의 append로 쓴다. 워커 여러 개가 같은 파일에 써도 줄이 섞이지 않는 것을 macOS에서 확인했다(ADR 001)
  if (out) appendFileSync(out, `${JSON.stringify(row)}\n`);
};
