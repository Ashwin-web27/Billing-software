import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const allowedHosts = [
    ...(env.VITE_ALLOWED_HOSTS || "").split(",").map((host) => host.trim()).filter(Boolean),
    "localhost",
    "127.0.0.1",
  ];

  return {
    plugins: [react()],
    preview: {
      host: "0.0.0.0",
      port: 5173,
      allowedHosts,
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
      allowedHosts,
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});