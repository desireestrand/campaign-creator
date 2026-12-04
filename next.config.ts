import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["lvh.me", "*.lvh.me"],
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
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
