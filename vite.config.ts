import { defineConfig } from 'vitest/config'
import { quickpickle } from 'quickpickle'

export default defineConfig({
  base: './',
  plugins: [quickpickle()],
  test: {
    include: ['features/*.feature', 'src/**/*.test.ts'],
    setupFiles: ['./features/steps.ts'],
  },
})
