import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["qrcode"],
  output: "standalone",
};

export default nextConfig;
