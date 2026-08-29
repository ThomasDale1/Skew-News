import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Sources are configured dynamically in Supabase, so scraped article images can come
    // from any news CDN. Allow any HTTPS host rather than maintaining a per-source list.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
