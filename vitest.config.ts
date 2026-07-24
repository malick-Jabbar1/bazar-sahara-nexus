import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  test: {
    environment: "jsdom",
    include: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "e2e/**/*.test.ts",
      "scripts/**/*.test.mjs",
    ],
    // Don't try to execute Playwright .spec.ts files via vitest.
    exclude: ["e2e/**/*.spec.ts", "node_modules/**", "dist/**"],
    globals: false,
  },
});
