import type { ReactNode } from "react";

/** Page header used by Contacts, Lead Followup and Tasks: eyebrow, title, subtitle, optional actions. Dark gradient by default; `light` gives a white header. */
export default function PageHeader({ eyebrow, title, subtitle, light = false, children }: {
  eyebrow?: string; title: string; subtitle: string; light?: boolean; children?: ReactNode;
}) {
  return (
    <header className={light
      ? "relative overflow-hidden rounded-2xl bg-white border border-[#E7E7EA] text-[#1A1C21] shadow-sm"
      : "relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#09302A] via-[#0E4D3A] to-[#155B47] text-white shadow-lg shadow-[#0E4D3A]/20"}>
      {!light && <div className="pointer-events-none absolute -top-24 -left-16 h-80 w-80 rounded-full bg-[#0E7A4F]/20 blur-3xl" />}
      {!light && <div className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-[#155B47]/30 blur-3xl" />}
      <div className="relative flex flex-col justify-between gap-5 p-5 sm:p-7 lg:flex-row lg:items-end">
        <div className="max-w-xl">
          {eyebrow && (
            <p className={`inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] ${light ? "text-[#0E4D3A]" : "text-[#9ED8B8]"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${light ? "bg-[#0E7A4F]" : "bg-[#9ED8B8]"}`} /> {eyebrow}
            </p>
          )}
          <h1 className={`mt-2 text-[26px] font-extrabold leading-tight tracking-tight sm:text-[34px] ${light ? "text-[#1A1C21]" : ""}`}>{title}</h1>
          <p className={`mt-2 text-sm leading-relaxed sm:text-[15px] ${light ? "text-[#6B7080]" : "text-white/70"}`}>{subtitle}</p>
        </div>
        {children && <div className="grid shrink-0 grid-cols-1 gap-3 sm:flex">{children}</div>}
      </div>
    </header>
  );
}
