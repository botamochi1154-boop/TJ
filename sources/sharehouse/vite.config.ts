import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

// base './' で、どのフォルダに置いても動く。出力先は TJ の public/sharehouse
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "./",
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: { outDir: "../../public/sharehouse", emptyOutDir: true, chunkSizeWarningLimit: 900 },
});
