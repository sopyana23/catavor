import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  server: { fs: { allow: ['.', '../shared'] } },
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react'] },
  plugins: [react()],
  envDir: '../../',
  base: '/desktop/',
  build: {
    outDir: '../../public/desktop',
    // Kosongkan outDir tiap build agar bundel lama tidak menumpuk
    // dan aset usang tidak ikut ter-deploy. Aman: berkas statis di
    // frontend/desktop/public/ disalin ulang secara utuh tiap build.
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('pdfjs-dist')) return 'vendor-pdfjs'
          if (id.includes('lucide-react')) return 'vendor-icons'
          if (id.includes('/react/') || id.includes('\\react\\') || id.includes('react-dom') || id.includes('scheduler')) {
            return 'vendor-react'
          }
          return undefined
        }
      }
    }
  }
})
