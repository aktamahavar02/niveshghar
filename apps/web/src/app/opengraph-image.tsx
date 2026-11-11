import { ImageResponse } from "next/og";

import { logoSvg } from "@/lib/logo-paths";

export const alt = "NiveshGhar: check any Gujarat RERA project before you pay the booking amount";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview shown when the site is shared on WhatsApp, X, LinkedIn and the like. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#0a0a0a",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 38, fontWeight: 700 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/svg+xml;utf8,${encodeURIComponent(logoSvg("#fafafa"))}`} width={64} height={64} alt="" />
          NiveshGhar
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
            Check the project before you pay the booking amount.
          </div>
          <div style={{ fontSize: 32, color: "#a3a3a3" }}>
            Bookings, construction, deadlines and builder records for 17,723 Gujarat RERA projects.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
