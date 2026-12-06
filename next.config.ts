import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@cloudflare/playwright"],
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.gstatic.com",
      },
      {
        protocol: "https",
        hostname: "hatscripts.github.io",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      {
        protocol: "https",
        hostname: "*.r2.dev",
      },
      {
        protocol: "https",
        hostname: "cdn.faretarget.com",
      },
    ],
  },
};

export default nextConfig;
