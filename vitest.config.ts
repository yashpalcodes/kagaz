import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "html", "json-summary"],
      reportsDirectory: "coverage",
      include: ["backend/src/**/*.ts"],
      exclude: [
        "**/*.test.ts",
        "backend/src/testing/**",
        "backend/src/server.ts",
        "backend/src/**/*[cC]li.ts",
        "backend/src/data/report.ts",
        "backend/src/**/index.ts",
        "backend/src/**/types.ts",
        "backend/src/data/schemeTypes.ts",
      ],
      thresholds: { statements: 85, lines: 85, functions: 85, branches: 75 },
    },
  },
});
