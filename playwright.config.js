import { defineConfig } from '@playwright/test'
import { randomUUID } from 'node:crypto'
process.env.TEST_ADMIN_PASSWORD ??= randomUUID()
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  workers: 1,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4387',
    launchOptions: { executablePath: process.env.CHROME },
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
  webServer: {
    command: 'node tests/site.js',
    url: 'http://127.0.0.1:4387',
    reuseExistingServer: false,
  },
  reporter: 'list',
})
