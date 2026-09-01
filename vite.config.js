import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// A wrong base path is the most common cause of a blank deployed page.
// Override with VITE_BASE=/ for local static previews or a custom domain.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/pre-sales-orchestration-demo/',
  plugins: [react()],
  build: { outDir: 'dist', assetsDir: 'assets' },
})
