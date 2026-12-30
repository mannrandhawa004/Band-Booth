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
  const isDev = mode === "development" || process.env.NODE_ENV === "development";
  const defaultTarget = isDev ? "http://localhost:5000" : "https://band-booth-backend.onrender.com";
  const target = BAND_BOOTH_API_TARGET?.trim() || defaultTarget;
  const proxy = {
    "/api": { target, changeOrigin: true },
    "/uploads": { target, changeOrigin: true },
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
    build: {
      target: "es2020",
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (id.includes("three")) return "three-vendor";
            if (id.includes("recharts") || id.includes("d3-")) return "charts-vendor";
            if (id.includes("motion") || id.includes("framer-motion")) return "motion-vendor";
            if (id.includes("lucide-react")) return "icons-vendor";
            if (id.includes("react-dom") || id.includes("react-router") || id.includes("/react/")) {
              return "react-vendor";
            }
            return undefined;
          },
        },
      },
    },
  };
});
