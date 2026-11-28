import { DM_Sans } from "next/font/google";

/** Popups are rendered into <body>, outside the dashboard's font, so they set it themselves. */
export const waFont = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });
