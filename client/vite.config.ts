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
  const { createFooterHandler } = await import("./server/footer.mjs");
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
    footer: createFooterHandler(),
  };
}

const localApi: Plugin = {
  name: "local-api",
  async configureServer(server) {
    const handlers = await localApiHandlers(server.config);
    server.middlewares.use((request, response, next) => {
      void handlers.auth(request, response, () => {
        void handlers.footer(request, response, next);
      });
    });
  },
  async configurePreviewServer(server) {
    const handlers = await localApiHandlers(server.config);
    server.middlewares.use((request, response, next) => {
      void handlers.auth(request, response, () => {
        void handlers.footer(request, response, next);
      });
    });
  },
};

// https://vite.dev/config/
export default defineConfig({
  // Relative asset URLs let the built index.html also run from disk or a
  // subdirectory, not only from a server's root.
  base: "./",
  plugins: [react(), tailwindcss(), viteSingleFile(), localApi],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
