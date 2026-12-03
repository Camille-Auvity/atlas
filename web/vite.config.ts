import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { pageFiles } from './pageFiles.ts'
import { PAGE_PATHS } from './src/lib/paths.ts'

// https://vite.dev/config/
export default defineConfig({
  // "/" in dev; GitHub Pages serves this site under /atlas/, set via
  // VITE_BASE in the `build:pages` script and the deploy workflow.
  base: process.env.VITE_BASE ?? "/",
  plugins: [react(), pageFiles(PAGE_PATHS)],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
