import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Neon's WebSocket driver and `ws` (optional native add-ons) run as plain Node modules.
  serverExternalPackages: ["@neondatabase/serverless", "ws"],
};

export default nextConfig;
