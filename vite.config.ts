import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [VitePWA({ registerType: "autoUpdate", injectRegister: null, manifest: false, devOptions: { enabled: false }, workbox: { globPatterns: ["**/*.{js,css,html,png,webp,svg,webmanifest}"], maximumFileSizeToCacheInBytes: 8 * 1024 * 1024, navigateFallback: null, runtimeCaching: [{ urlPattern: ({request,url}) => request.mode === "navigate" && !url.pathname.startsWith("/~oauth"), handler: "NetworkFirst", options: { cacheName: "pbe-pages", networkTimeoutSeconds: 5 } }, { urlPattern: ({url, sameOrigin}) => sameOrigin && /^\/assets\/.+[-.][a-zA-Z0-9_-]+\.(js|css|png|svg)$/.test(url.pathname), handler: "CacheFirst", options: { cacheName: "pbe-hashed-assets" } }] } }), react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
