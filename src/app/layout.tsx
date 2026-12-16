import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "My-Planner", template: "%s · My-Planner" },
  description: "Private content planner for PocketCalorie.",
  icons: { icon: "/icon.png", apple: "/icon.png" },
  robots: { index: false, follow: false, nocache: true },
  appleWebApp: { capable: true, title: "My-Planner", statusBarStyle: "default" },
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content",
  themeColor: "#ffffff", colorScheme: "light",
};

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
