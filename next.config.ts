import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // The product catalogue moved from /home to /products; keep old links and bookmarks working.
  redirects: async () => [{ source: "/home", destination: "/products", permanent: true }],
  experimental: {
    // Tournament registrations upload Aadhaar cards and photos; a corporate team form carries a whole
    // team's documents (photos are shrunk in the browser first).
    serverActions: { bodySizeLimit: "40mb" },
    proxyClientMaxBodySize: "40mb",
  },
  partialPrefetching: true,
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
