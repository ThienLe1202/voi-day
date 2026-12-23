import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// Đường dẫn tương đối và script thường (không phải module) để bản build chạy được ở mọi nơi đặt file.
const classicScript = {
  name: 'classic-script',
  enforce: 'post',
  transformIndexHtml: (html) =>
    html.replace(/<script type="module" crossorigin/g, '<script defer').replace(/ crossorigin(?= href="\.\/)/g, ''),
}

export default defineConfig({
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [react(), tailwindcss(), classicScript],
  build: { chunkSizeWarningLimit: 1500, modulePreload: false, rollupOptions: { output: { format: 'iife' } } },
})
