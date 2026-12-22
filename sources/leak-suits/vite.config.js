import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
// base './' で、どのフォルダに置いても動く。manifest とアイコンは public/ に置き、出力先へそのままコピーされる
export default defineConfig({ plugins: [tailwindcss()], base: './', build: { outDir: '../../public/leak-suits', emptyOutDir: true } });
