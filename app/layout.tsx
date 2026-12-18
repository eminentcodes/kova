import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Motion } from "@/components/site/Motion";
import "./motion.css";

export const metadata: Metadata = {
  title: {
    default: "Kova — Instant Naira invoices. Tamper-proof receipts.",
    template: "%s · Kova",
  },
  description:
    "Kova turns any Naira quote into a payment link, QR code or WhatsApp invoice, then issues an ML-DSA-65 signed receipt any staff member can verify in one second.",
  applicationName: "Kova",
  icons: { icon: [{ url: "/kova-mark.svg", type: "image/svg+xml", sizes: "any" }] },
  openGraph: {
    title: "Kova — Instant Naira invoices. Tamper-proof receipts.",
    description:
      "Quote by link, QR or WhatsApp. Get paid by bank transfer or wallet. Verify every alert in one second with ML-DSA-65 receipts.",
    type: "website",
  },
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
