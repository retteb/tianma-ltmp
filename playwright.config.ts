import { defineConfig } from "@playwright/test";
const baseURL = process.env.BASE_URL || "/";
const serverDirectory = baseURL === "/" ? "dist" : "public-server";
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: `http://127.0.0.1:4321${baseURL}`, viewport: { width: 1440, height: 1000 } },
  webServer: { command: `npx serve -l 4321 ${serverDirectory}`, url: `http://127.0.0.1:4321${baseURL}`, reuseExistingServer: true },
});
