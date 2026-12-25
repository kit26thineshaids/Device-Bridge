import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt =
  "Device Bridge — Zero-Fee Laptop Access, Live Coding & Bio Science Hub";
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
            "linear-gradient(135deg, #06090f 0%, #072235 48%, #065f46 100%)",
          color: "#f8fafc",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "60px",
              height: "60px",
              borderRadius: "16px",
              background: "linear-gradient(135deg, #0284c7, #0891b2, #10b981)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              width="38"
              height="38"
              viewBox="0 0 32 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M5 21C7.5 11 24.5 11 27 21"
                stroke="#ffffff"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M3.5 21h25"
                stroke="#ffffff"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M16 12.5v8.5"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="6.5" cy="21" r="2.3" fill="#ffffff" />
              <circle cx="25.5" cy="21" r="2.3" fill="#ffffff" />
              <circle cx="16" cy="9" r="2.1" fill="#ffffff" />
            </svg>
          </div>
          <div style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "0.06em" }}>
            DEVICE BRIDGE
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 800,
              lineHeight: 1.08,
              maxWidth: "980px",
            }}
          >
            Bridging the Laptop Access Gap for Every Student
          </div>
          <div style={{ fontSize: "26px", color: "#cbd5e1", maxWidth: "920px" }}>
            Free laptop lending &amp; donations &bull; Solve Bridge &bull; Debug Today &bull;
            Quiz Today &bull; Bio Today &amp; Bio Debug
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "22px",
            color: "#67e8f9",
          }}
        >
          <span>AI-Moderated &bull; Web Crypto E2EE &bull; Live Sandbox</span>
          <span>device-bridge-tau.vercel.app</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
