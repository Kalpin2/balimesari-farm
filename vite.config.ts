import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // three + drei memang besar dan hanya ada di chunk landing (lazy).
    // manualChunks sengaja tidak dipakai: kalau React dijadikan satu grup manual,
    // rollup menaruh React di chunk yang juga berisi three, sehingga semua route
    // ikut mengunduh three.
    chunkSizeWarningLimit: 1300,
  },
})
