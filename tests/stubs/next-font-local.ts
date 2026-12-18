// Stand-in for next/font/local, which requires the Next.js build pipeline.
// Returns the same shape that real font functions return so imports don't throw.
export default function localFont() {
  return { className: "", style: {}, variable: "" };
}
