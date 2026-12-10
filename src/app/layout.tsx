import type { Metadata, Viewport } from "next";
import "@fontsource/be-vietnam-pro/300.css";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "./globals.css";
import { EVENT } from "@/lib/config";

export const metadata: Metadata = {
  title: `${EVENT.name} · Check-in`,
  description: "Vietnam Airlines — Year End Party check-in",
  appleWebApp: { capable: true, title: EVENT.flight, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // lets the teal background run under the iPhone notch / home indicator
  themeColor: "#064a5c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
