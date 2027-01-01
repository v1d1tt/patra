import { defineConfig } from 'vitest/config'

export default defineConfig({
  define: { __LOCAL_DB__: 'true' },
  test: { include: ['tests/unit/**/*.test.ts'] },
})
