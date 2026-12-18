import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ToastProvider } from "@/components/ui/Toast";

export const metadata: Metadata = {
  title: {
    default: "Device Bridge Platform | Bridging the Laptop Access Gap",
    template: "%s | Device Bridge Platform",
  },
  description:
    "Connecting college students who need laptops with donors, faculty, seniors, and IT partners. Supporting SDG 10 & SDG 12. Built by Device Bridge Team (CSE & AIDS).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
