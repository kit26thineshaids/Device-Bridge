import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt =
  "Device Bridge — Cyber Access Network, Live Coding & Bio Lab Hub";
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
            "linear-gradient(135deg, #020805 0%, #051c12 52%, #064e3b 100%)",
          color: "#dcffea",
          fontFamily: "ui-monospace, monospace",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "60px",
              height: "60px",
              borderRadius: "16px",
              background: "#020805",
              border: "3px solid #00ff88",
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
                stroke="#00ff88"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M3.5 21h25"
                stroke="#00ff88"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M16 12.5v8.5"
                stroke="#00ff88"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="6.5" cy="21" r="2.3" fill="#00ff88" />
              <circle cx="25.5" cy="21" r="2.3" fill="#00ff88" />
              <circle cx="16" cy="9" r="2.1" fill="#00ff88" />
            </svg>
          </div>
          <div style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "0.08em", color: "#00ff88" }}>
            DEVICE_BRIDGE // ROOT
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 800,
              lineHeight: 1.1,
              maxWidth: "980px",
            }}
          >
            Bridging the Laptop Access Gap for Every Student
          </div>
          <div style={{ fontSize: "24px", color: "#74b892", maxWidth: "920px" }}>
            &gt; Free Laptops &bull; Solve Bridge &bull; Debug Today &bull; Quiz Today &bull;
            Bio Today &amp; Bio Debug
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "22px",
            color: "#00ff88",
          }}
        >
          <span>[RLS + E2EE + AI_SAFETY: ACTIVE]</span>
          <span>device-bridge-tau.vercel.app</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
