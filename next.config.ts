import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  images: { remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }, { protocol: "https", hostname: "*.cdninstagram.com" }, { protocol: "https", hostname: "*.fbcdn.net" }] },
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
};
export default config;
