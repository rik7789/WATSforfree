import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Browser fixtures get their own build, without local database credentials.
  distDir: process.env.WATS_BROWSER_TEST === 'true' ? '.next-browser' : '.next',
};

export default nextConfig;
