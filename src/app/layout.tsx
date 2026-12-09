import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Malayalam } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

// One family for the whole app. Inter covers Latin; Noto Sans Malayalam covers Malayalam text.
// Both are self-hosted by next/font and exposed as CSS variables that globals.css reads.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const malayalam = Noto_Sans_Malayalam({ subsets: ["malayalam"], weight: ["400", "500", "600"], variable: "--font-malayalam", display: "swap" });

export const metadata: Metadata = {
  title: "Ogera CRM",
  description: "Ogera CRM sales operations portal",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Ogera CRM",
  },
};

export const viewport: Viewport = {
  themeColor: "#112a46",
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${malayalam.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
