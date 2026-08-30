import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Frontend runs on :5173, backend on :3001. Proxy /api to Express so the
// browser makes same-origin requests during development.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3001",
    },
  },
});
