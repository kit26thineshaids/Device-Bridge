import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ToastProvider } from "@/components/ui/Toast";

const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://device-bridge-tau.vercel.app";

export const viewport: Viewport = {
  themeColor: "#020805",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Device Bridge Platform | Bridging the Laptop Access Gap",
    template: "%s | Device Bridge Platform",
  },
  description:
    "Device Bridge Platform connects financially struggling college students with donors, faculty, seniors, and IT partners for zero-fee laptop lending and donations. Supporting UN SDG 10 & SDG 12 with AI moderation and end-to-end encryption.",
  applicationName: "Device Bridge Platform",
  appleWebApp: {
    capable: true,
    title: "Device Bridge",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  keywords: [
    "Device Bridge",
    "Device Bridge Platform",
    "free laptops for college students",
    "laptop donation platform",
    "student laptop lending",
    "donate unused laptops",
    "SDG 10 reduced inequalities",
    "SDG 12 responsible consumption",
    "educational equity",
  ],
  authors: [{ name: "Device Bridge Team" }],
  creator: "Device Bridge Team",
  publisher: "Device Bridge Team",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Device Bridge Platform",
    title: "Device Bridge Platform | Bridging the Laptop Access Gap",
    description:
      "Zero-fee laptop lending and donations connecting college students with donors, faculty, alumni, and IT partners. AI-moderated & E2EE secured.",
    images: [
      {
        url: "/logo.png",
        width: 1536,
        height: 1024,
        alt: "Device Bridge — Connect • Manage • Empower",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Device Bridge Platform | Bridging the Laptop Access Gap",
    description:
      "Zero-fee laptop lending and donations connecting college students with donors, faculty, alumni, and IT partners.",
    images: ["/logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "Device Bridge Platform",
      alternateName: "Device Bridge",
      url: SITE_URL,
      description:
        "Zero-fee laptop lending and donation platform connecting college students with donors, faculty, alumni, and IT partners.",
    },
    {
      "@type": "Organization",
      name: "Device Bridge Team",
      url: SITE_URL,
      email: "devicebridgekit@gmail.com",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
