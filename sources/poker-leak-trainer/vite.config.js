import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base './' で、どのフォルダに置いても動く。出力先は TJ の public/poker-leak-trainer
export default defineConfig({ plugins: [react()], base: './', build: { outDir: '../../public/poker-leak-trainer', emptyOutDir: true } });
