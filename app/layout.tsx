import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Motion } from "@/components/site/Motion";
import "./motion.css";

export const metadata: Metadata = {
  title: "Kova · Naira on the bill. Dollars in the till.",
  description: "Collect a naira-priced payment or send test dollars by private link on the QDay Aevum testnet.",
  icons: { icon: [{ url: "/kova-mark.svg", type: "image/svg+xml", sizes: "any" }] },
};

export const viewport: Viewport = {
  themeColor: "#f8f9f5",
  viewportFit: "cover",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/fonts/HostGrotesk-variable.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
      </head>
      <body><Motion />{children}</body>
    </html>
  );
}
