import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev: run `php -S 127.0.0.1:8080 dev-router.php` in the repo root, then `npm run dev` here.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:8080' } },
  build: { outDir: 'dist', chunkSizeWarningLimit: 900 },
})
