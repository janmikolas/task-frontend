import {defineConfig} from '@playwright/test';

const port = 4173;
const baseURL = `http://127.0.0.1:${port}`;
const buildDir = './tmp/playwright-build';

export default defineConfig({
  testDir: './e2e',
  outputDir: './tmp/playwright',
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL,
    browserName: 'chromium',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run build -- --outDir ${buildDir} && npm run preview -- --outDir ${buildDir} --host 127.0.0.1 --port ${port} --strictPort`,
    url: `${baseURL}/api/health`,
  },
});
