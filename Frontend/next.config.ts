import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: { formats: ["image/avif", "image/webp"] },
  // The previous site had separate pages; keep those links working.
  async redirects() {
    return [
      { source: "/about", destination: "/#about", permanent: false },
      { source: "/work/:slug", destination: "/projects/:slug", permanent: false },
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
