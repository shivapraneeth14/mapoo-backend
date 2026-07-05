import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.js'],
    setupFiles: ['src/test-setup.js'],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
})
