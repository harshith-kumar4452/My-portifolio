import type { NextConfig } from "next";

/** Where uploaded files are kept, once the Studio is connected. Pictures from anywhere else are refused. */
const store = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL) : null;

const local = store?.hostname === "127.0.0.1"; // the stand-in on the owner's own computer

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
        { key: "Content-Security-Policy", value: "base-uri 'self'; frame-ancestors 'self'; object-src 'none'" },
      ],
    }];
  },
  // What is published to the stand-in is gone when it stops, so no page made from it may stay behind.
  experimental: { isrFlushToDisk: !local },
  images: {
    formats: ["image/webp"],
    ...(store && {
      remotePatterns: ["public/site", "sign/studio"].map((place) => ({
        protocol: store.protocol.slice(0, -1) as "http" | "https", hostname: store.hostname, port: store.port, pathname: `/storage/v1/object/${place}/**`,
      })),
      dangerouslyAllowLocalIP: local,
    }),
  },
  // The previous site had separate pages; keep those links working.
  async redirects() {
    return [
      ...["/work/:name", "/assets/img/share", "/assets/img/harshith", "/workspace/still"].map((path) => ({
        source: path + ".jpg", destination: path + ".webp", permanent: true,
      })),
      { source: "/about", destination: "/#about", permanent: false },
      // Letters and dashes only, so the pictures kept in public/work are not redirected as well.
      { source: "/work/:slug([a-z-]+)", destination: "/projects/:slug", permanent: false },
      { source: "/skills", destination: "/#stack", permanent: false },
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
