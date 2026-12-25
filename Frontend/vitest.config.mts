import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": here("./src"),
      // The same physics engine, in the build that Node can load.
      "@dimforge/rapier3d": here("./tests/rapier.ts"),
      // Only there to stop server code reaching the browser's bundle, which a test does not build.
      "server-only": here("./tests/empty.ts"),
    },
  },
  test: { include: ["tests/unit/**/*.test.{ts,tsx}"], environment: "node", setupFiles: "./tests/unit/setup.ts" },
});
