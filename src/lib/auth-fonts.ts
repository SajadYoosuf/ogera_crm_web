import localFont from "next/font/local";

// Fonts for the sign-in screens. Each one sets a CSS variable that the login styles read.
// The woff2 files live in src/fonts (Google Fonts, SIL Open Font License). They are bundled
// instead of fetched from Google at build time, because that fetch failed on Vercel.
export const sora = localFont({
  src: [
    { path: "../fonts/sora-400-latin.woff2", weight: "400", style: "normal" },
    { path: "../fonts/sora-600-latin.woff2", weight: "600", style: "normal" },
    { path: "../fonts/sora-700-latin.woff2", weight: "700", style: "normal" },
    { path: "../fonts/sora-800-latin.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-sora",
  display: "swap",
});

export const dmSans = localFont({
  src: [
    { path: "../fonts/dm-sans-400-latin.woff2", weight: "400", style: "normal" },
    { path: "../fonts/dm-sans-500-latin.woff2", weight: "500", style: "normal" },
    { path: "../fonts/dm-sans-600-latin.woff2", weight: "600", style: "normal" },
    { path: "../fonts/dm-sans-700-latin.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-dm-sans",
  display: "swap",
});

// Malayalam script. The Malayalam subset file is used alone (no unicode-range split as Google CSS had).
export const notoMalayalam = localFont({
  src: [
    { path: "../fonts/noto-sans-malayalam-500-malayalam.woff2", weight: "500", style: "normal" },
    { path: "../fonts/noto-sans-malayalam-600-malayalam.woff2", weight: "600", style: "normal" },
    { path: "../fonts/noto-sans-malayalam-700-malayalam.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-malayalam",
  display: "swap",
});
