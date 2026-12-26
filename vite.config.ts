import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: './',
  define: { __DEMO__: JSON.stringify(mode === 'demo') },
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  test: { testTimeout: 60000, hookTimeout: 60000 },
}))
