import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["xlsx"],
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "date-fns", "date-fns-jalali"],
  },
};

export default nextConfig;
