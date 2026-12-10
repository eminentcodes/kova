import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Motion } from "@/components/site/Motion";
import "./motion.css";

export const metadata: Metadata = {
  title: "Kova · Naira on the bill. Dollars in the till.",
  description: "Bill customers in naira and collect tUSD8 by QR code or payment link on the QDay Aevum testnet. Kova’s treasury covers checkout gas.",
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
