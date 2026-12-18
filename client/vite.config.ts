import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { BAND_BOOTH_API_TARGET } = loadEnv(mode, process.cwd(), "BAND_BOOTH_");
  const target = BAND_BOOTH_API_TARGET?.trim() || "http://localhost:5000";
  const proxy = {
    "/api/settings": { target, changeOrigin: true },
    "/api/user": { target, changeOrigin: true },
    "/api/admin": { target, changeOrigin: true },
  };

  return {
    // Relative asset URLs let the built index.html also run from disk or a subdirectory.
    base: "./",
    plugins: [react(), tailwindcss()],
    server: { proxy },
    preview: { proxy },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
      },
    },
  };
});
