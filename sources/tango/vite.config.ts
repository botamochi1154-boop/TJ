import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
// 書体もスクリプトも index.html 1つにまとめ、通信なしで動くようにする
export default defineConfig({ plugins: [react(), tailwindcss(), viteSingleFile()], base: './', build: { assetsInlineLimit: 1e8, outDir: '../../public/tango', emptyOutDir: true } })
