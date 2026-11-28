import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages altında /<repo-adı>/ yolundan yayınlanır; deploy workflow'u VITE_BASE'i ayarlar.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), tailwindcss()],
  build: {
    // Eski iPhone/Safari sürümlerinde de çalışsın (varsayılan hedef iOS 16.4+)
    target: ['es2020', 'safari14', 'ios14', 'chrome90', 'firefox90'],
  },
  test: {
    include: ['tests/**/*.test.{ts,js}'],
  },
})
