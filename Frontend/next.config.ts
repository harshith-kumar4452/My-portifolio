import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: { formats: ["image/avif", "image/webp"] },
  // The previous site had separate pages; keep those links working.
  async redirects() {
    return [
      { source: "/about", destination: "/#about", permanent: false },
      // Letters and dashes only, so the pictures kept in public/work are not redirected as well.
      { source: "/work/:slug([a-z-]+)", destination: "/projects/:slug", permanent: false },
      { source: "/skills", destination: "/#stack", permanent: false },
      { source: "/projects", destination: "/#work", permanent: false },
      { source: "/achievements", destination: "/#achievements", permanent: false },
      { source: "/contact", destination: "/#contact", permanent: false },
    ];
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
