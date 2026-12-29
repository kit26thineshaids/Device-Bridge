import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://device-bridge-tau.vercel.app";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE_URL.replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/marketplace",
          "/download",
          "/laptop-today",
          "/bio-today",
          "/bio-debug",
          "/quiz-today",
          "/debug-today",
          "/solve-bridge",
          "/about",
          "/security",
          "/restrictions",
          "/auth/student",
          "/auth/donor",
          "/auth/faculty",
        ],
        disallow: [
          "/admin",
          "/dashboard",
          "/profile",
          "/api/",
          "/auth/admin",
          "/auth/callback",
          "/unauthorized",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
