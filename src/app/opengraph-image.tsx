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
          <svg
            width="64"
            height="64"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M32 6L55 19.2V44.8L32 58L9 44.8V19.2L32 6Z"
              fill="#020805"
              stroke="#00ff88"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M21 24L31 32L21 40"
              stroke="#00ff88"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M34 40H44"
              stroke="#22d3ee"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle cx="32" cy="6" r="3" fill="#00ff88" />
          </svg>
          <div style={{ fontSize: "30px", fontWeight: 900, letterSpacing: "0.08em", color: "#00ff88" }}>
            DEVICEBRIDGE // &gt;_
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
