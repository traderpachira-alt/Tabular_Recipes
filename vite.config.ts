import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages altında /<repo-adı>/ yolundan yayınlanır; deploy workflow'u VITE_BASE'i ayarlar.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), tailwindcss()],
  test: {
    include: ['tests/**/*.test.{ts,js}'],
  },
})
