import "@niveshghar/env/web";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typedRoutes: true,
  reactCompiler: true,
  // Bottom-left covers the sidebar's login button, and top-right the map preview's close button. Dev only.
  devIndicators: { position: "top-left" },
};

export default nextConfig;
