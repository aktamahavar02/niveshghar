import "@niveshghar/env/web";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typedRoutes: true,
  reactCompiler: true,
  // The Vercel deployment runs web and server as two services (vercel.json), and there /_next/image answers
  // 404, so optimised images never load. Images are served as the files themselves: keep them small and in
  // WebP before adding them (the landing hero's are in src/assets/hero).
  images: { unoptimized: true },
  // Bottom-left covers the sidebar's login button, and top-right the map preview's close button. Dev only.
  devIndicators: { position: "top-left" },
};

export default nextConfig;
