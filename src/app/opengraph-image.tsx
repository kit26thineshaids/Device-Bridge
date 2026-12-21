import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt =
  "Device Bridge Platform — Bridging the Laptop Access Gap for Every Student";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background:
            "linear-gradient(135deg, #06090f 0%, #082032 50%, #0e7490 100%)",
          color: "#f8fafc",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "14px",
              background: "linear-gradient(135deg, #0284c7, #06b6d4)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 800,
              color: "#ffffff",
            }}
          >
            +
          </div>
          <div style={{ fontSize: "28px", fontWeight: 700, letterSpacing: "0.06em" }}>
            DEVICE BRIDGE PLATFORM
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.1,
              maxWidth: "980px",
            }}
          >
            Bridging the Laptop Access Gap for Every Student
          </div>
          <div style={{ fontSize: "28px", color: "#cbd5e1", maxWidth: "900px" }}>
            Zero-fee laptop lending and donations connecting students with donors,
            faculty, alumni, and IT partners.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "22px",
            color: "#7dd3fc",
          }}
        >
          <span>SDG 10 &amp; SDG 12 &bull; AI-Moderated &amp; E2EE</span>
          <span>device-bridge-tau.vercel.app</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
