import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolveCatavorManualChunk } from '../shared/build/viteChunking.mts'

// https://vite.dev/config/
export default defineConfig({
  server: { fs: { allow: ['.', '../shared'] } },
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react'] },
  plugins: [react()],
  envDir: '../../',
  base: '/tablet/',
  build: {
    outDir: '../../public/tablet',
    // Kosongkan outDir tiap build agar bundel lama tidak menumpuk
    // dan aset usang tidak ikut ter-deploy. Aman: berkas statis di
    // frontend/tablet/public/ disalin ulang secara utuh tiap build.
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash]-t.js',
        chunkFileNames: 'assets/[name]-[hash]-t.js',
        manualChunks: resolveCatavorManualChunk
      }
    }
  }
})
