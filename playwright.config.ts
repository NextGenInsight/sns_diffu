import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export default defineConfig({
  testDir: "tests/browser",
  // Browser scenarios share one local database and a development server.
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4327",
    viewport: { width: 390, height: 844 },
    launchOptions: { executablePath: existsSync(chrome) ? chrome : undefined },
  },
  webServer: {
    command: "next dev --webpack -H 127.0.0.1 -p 4327",
    env: {
      E2E_LOCAL_DB: "1",
      SUPABASE_URL: "",
      DATABASE_URL: "",
      APP_ORIGIN: "http://127.0.0.1:4327",
    },
    url: "http://127.0.0.1:4327",
    reuseExistingServer: !process.env.CI,
  },
});
