import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["lvh.me", "*.lvh.me"],
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Dev only: React debug info over a separate WebSocket races the page
    // stream and throws "chunk.reason.enqueueModel" errors. Keep it in the payload.
    reactDebugChannel: false,
  },
  images: {
    localPatterns: [
      { pathname: "/uploads/**", search: "" },
      { pathname: "/floda-logo.svg", search: "" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
