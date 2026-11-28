import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Sürüm: yayında commit kısa kodu, yerelde "dev". Uygulama version.json'ı yoklayarak yeni sürümü fark eder.
const APP_VERSION = (process.env.APP_VERSION ?? 'dev').slice(0, 7)

function versionFile(): Plugin {
  return {
    name: 'version-file',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: APP_VERSION, builtAt: new Date().toISOString() }) })
    },
  }
}

// GitHub Pages altında /<repo-adı>/ yolundan yayınlanır; deploy workflow'u VITE_BASE'i ayarlar.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), tailwindcss(), versionFile()],
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
  },
  build: {
    // Eski iPhone/Safari sürümlerinde de çalışsın (varsayılan hedef iOS 16.4+)
    target: ['es2020', 'safari14', 'ios14', 'chrome90', 'firefox90'],
  },
  test: {
    include: ['tests/**/*.test.{ts,js}'],
  },
})
