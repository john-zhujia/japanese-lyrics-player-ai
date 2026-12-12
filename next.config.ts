import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@neteasecloudmusicapienhanced/api"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
