import "@niveshghar/env/web";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typedRoutes: true,
  reactCompiler: true,
  // The default bottom-left spot covers the login button in the sidebar. Dev only.
  devIndicators: { position: "top-right" },
};

export default nextConfig;
