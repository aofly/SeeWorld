import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  timeout: 120000,
  expect: { timeout: 18000 },
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4180',
    viewport: { width: 1366, height: 820 },
    reducedMotion: 'reduce',
    launchOptions: {
      executablePath: process.env.CHROMIUM,
      args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
    },
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4180 --strictPort',
    url: 'http://127.0.0.1:4180',
    timeout: 45000,
  },
})
