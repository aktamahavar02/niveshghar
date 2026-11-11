import { ImageResponse } from "next/og";

import { logoSvg } from "@/lib/logo-paths";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The home-screen icon on iPhones and iPads: the mark on white, with room around it. */
export default function AppleIcon() {
  const src = `data:image/svg+xml;utf8,${encodeURIComponent(logoSvg("#0a0a0a"))}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#ffffff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={124} height={124} alt="" />
      </div>
    ),
    size,
  );
}
