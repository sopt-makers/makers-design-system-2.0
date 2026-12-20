import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import { collectRules } from "./src/transforms/collect.ts";

export default defineConfig({
  test: {
    // jscodeshift testUtils가 전역 describe/it/expect를 쓴다
    globals: true,
  },
  build: {
    target: "node22",
    minify: false,
    outDir: "dist",
    lib: {
      entry: {
        cli: resolve(import.meta.dirname, "src/cli.ts"),
        // dist/transforms/<이름>/index.js. cli가 실행할 때 같은 함수로 다시 찾는다
        ...Object.fromEntries(
          collectRules(resolve(import.meta.dirname, "src/transforms")).map(
            ({ name, file }) => [`transforms/${name}/index`, file],
          ),
        ),
      },
    },
    rolldownOptions: {
      external: [/^node:/, /^jscodeshift/],
      output: [
        {
          format: "es",
          dir: "dist",
          entryFileNames: "[name].js",
        },
      ],
    },
  },
});
