// 규칙을 fixture input에 적용하고 MDS_LOG로 남긴 판정 항목을 돌려준다
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyTransform } from "jscodeshift/src/testUtils.js";
import type { FileRecord } from "../src/core/report.ts";
import type { Item } from "../src/core/site.ts";

export const recordsOf = (
  module: Parameters<typeof applyTransform>[0],
  testsDir: string,
  fixture: string,
): FileRecord[] => {
  const log = join(mkdtempSync(join(tmpdir(), "mds-log-")), "log.jsonl");
  const path = join(testsDir, "..", "__testfixtures__", `${fixture}.input.tsx`);
  process.env.MDS_LOG = log;
  try {
    applyTransform(
      module,
      {},
      { source: readFileSync(path, "utf8"), path },
      { parser: "tsx" },
    );
  } finally {
    delete process.env.MDS_LOG;
  }
  return readFileSync(log, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as FileRecord);
};

export const itemsOf = (...args: Parameters<typeof recordsOf>): Item[] =>
  recordsOf(...args).flatMap((r) => r.items);

/** 리뷰용 한 줄 요약: "줄 v1 status reason [v2] [결정 value]" */
export const brief = (items: Item[]): string[] =>
  items.map((i) =>
    [
      i.line,
      i.v1,
      i.status,
      i.reason,
      "v2" in i ? i.v2 : "",
      i.status === "decided" ? `${i.decisionId} ${i.value}` : "",
      i.check ?? "",
    ]
      .filter((x) => x !== "")
      .join(" "),
  );

/** fixture마다 네 status가 모두 나와야 한다 */
export const statuses = (items: Item[]) =>
  [...new Set(items.map((i) => i.status))].sort();
