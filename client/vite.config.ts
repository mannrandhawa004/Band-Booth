import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin, type ResolvedConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function localApiHandlers(config: ResolvedConfig) {
  const { createAuthHandler } = await import("./server/auth.mjs");
  const env = loadEnv(config.mode, config.envDir, "GOOGLE_");
  return {
    auth: createAuthHandler({
      secureCookies: false,
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        redirectUri: env.GOOGLE_REDIRECT_URI,
      },
    }),
  };
}

const localApi: Plugin = {
  name: "local-api",
  async configureServer(server) {
    const handlers = await localApiHandlers(server.config);
    server.middlewares.use((request, response, next) => {
      void handlers.auth(request, response, next);
    });
  },
  async configurePreviewServer(server) {
    const handlers = await localApiHandlers(server.config);
    server.middlewares.use((request, response, next) => {
      void handlers.auth(request, response, next);
    });
  },
};

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { BAND_BOOTH_API_TARGET } = loadEnv(mode, process.cwd(), "BAND_BOOTH_");
  const target = BAND_BOOTH_API_TARGET?.trim() || "http://localhost:5000";
  const proxy = {
    "/api/user": { target, changeOrigin: true },
    "/api/admin": { target, changeOrigin: true },
  };

  return {
    // Relative asset URLs let the built index.html also run from disk or a subdirectory.
    base: "./",
    plugins: [react(), tailwindcss(), viteSingleFile(), localApi],
    server: { proxy },
    preview: { proxy },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
      },
    },
  };
});
