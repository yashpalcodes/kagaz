import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "icons/apple-touch-icon.png"],
      manifest: {
        name: "Kagaz",
        short_name: "Kagaz",
        description: "Find the government schemes you qualify for and the documents to get first.",
        lang: "en",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#f8fafc",
        theme_color: "#0f766e",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        screenshots: [
          {
            src: "screenshots/wide.png",
            sizes: "1280x720",
            type: "image/png",
            form_factor: "wide",
            label: "Kagaz home screen on a computer",
          },
          {
            src: "screenshots/narrow.png",
            sizes: "540x960",
            type: "image/png",
            form_factor: "narrow",
            label: "Kagaz home screen on a phone",
          },
        ],
      },
      workbox: {
        // Only the app shell is cached. API responses describe a family's situation, so they never are.
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        // Screenshots are only read by the install dialog, so they are not worth caching.
        globIgnores: ["screenshots/**"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api/],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
