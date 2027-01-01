import { defineConfig, devices } from '@playwright/test'

// Each worktree can use its own ports, so two runs do not meet.
const port = Number(process.env.E2E_PORT ?? 4390)
const fakePort = port + 1

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: process.env.E2E_OUTPUT ?? 'test-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [['github'], ['line']] : 'line',
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    { command: `node tests/e2e/fake-sources.ts ${fakePort}`, port: fakePort },
    {
      command: 'node dist/server/entry.mjs',
      port,
      env: {
        HOST: 'localhost',
        PORT: String(port),
        LOCAL_DB_DIR: 'memory://',
        FAKE_SOURCES: `http://localhost:${fakePort}`,
        // The host that stands in for claude.ai and chatgpt.com.
        FAKE_CLIENTS: `http://localhost:${fakePort}`,
      },
    },
  ],
})
