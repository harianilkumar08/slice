import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { apiMiddleware } from "./server/api.ts";

export default defineConfig(({ mode }) => {
  // Load server-only secrets (no VITE_ prefix) into process.env for the dev API route.
  const env = loadEnv(mode, process.cwd(), "");
  for (const [k, v] of Object.entries(env)) if (!(k in process.env)) process.env[k] = v;
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "slice-api",
        configureServer(server) {
          server.middlewares.use("/api", apiMiddleware);
        },
        configurePreviewServer(server) {
          server.middlewares.use("/api", apiMiddleware);
        },
      },
    ],
    test: { environment: "node", include: ["src/**/*.test.ts"] },
  };
});
