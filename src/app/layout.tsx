import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Providers } from "@/components/Providers";
import "./globals.css";

// One family for the whole app. Inter covers Latin; Noto Sans Malayalam covers Malayalam text.
// Both come from files in src/fonts (SIL Open Font License) instead of a Google Fonts download at build
// time, which failed on Vercel. Each is exposed as a CSS variable that globals.css reads.
// Inter is the variable font, so one file serves every weight from 100 to 900.
const inter = localFont({
  src: [{ path: "../fonts/inter-variable-latin.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-inter",
  display: "swap",
});
// Malayalam only loads when a page uses it.
const malayalam = localFont({
  src: [
    { path: "../fonts/noto-sans-malayalam-500-malayalam.woff2", weight: "500", style: "normal" },
    { path: "../fonts/noto-sans-malayalam-600-malayalam.woff2", weight: "600", style: "normal" },
    { path: "../fonts/noto-sans-malayalam-700-malayalam.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-malayalam",
  display: "swap",
  preload: false,
});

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
  // Draw under the notch and the home bar when installed or full screen; the shell pads itself with env(safe-area-inset-*).
  viewportFit: "cover",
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
