import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";

export default defineWorkersConfig({
  test: {
    setupFiles: ["./test/setup.ts"],
    poolOptions: {
      workers: {
        remoteBindings: false,
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: {
            DEV: "1",
            MOCK_AI: "1",
            MOCK_EMAIL: "1",
            IP_HASH_SALT: "test-salt",
          },
        },
      },
    },
  },
});
