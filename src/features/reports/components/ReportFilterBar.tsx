"use client";

import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui";

/** Report buttons use the shared Button styles, so they match every other screen. */
export const GHOST = buttonClass("secondary", "md");
const PRIMARY = buttonClass("primary", "md");

type Props = {
  children: ReactNode;
  filtered: boolean;
  onReset: () => void;
  pdfBusy: boolean;
  pdfDisabled: boolean;
  onPdf: () => void;
};

/** The filter strip that floats over the bottom edge of the hero. Date, employee, status, reset and PDF. */
export default function ReportFilterBar({ children, filtered, onReset, pdfBusy, pdfDisabled, onPdf }: Props) {
  return (
    <section aria-label="Filters" className="relative z-10 rounded-card border border-navy-200 bg-white p-3 shadow-card sm:p-3.5">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
        {children}
        <div className="flex gap-2 sm:col-span-2 lg:ml-auto lg:col-span-1">
          {filtered ? (
            <button type="button" className={`${GHOST} flex-1 lg:flex-none`} onClick={onReset}>Reset</button>
          ) : null}
          <button type="button" className={`${PRIMARY} flex-1 lg:flex-none`} disabled={pdfDisabled} onClick={onPdf}>
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
            {pdfBusy ? "Preparing PDF…" : "Download PDF"}
          </button>
        </div>
      </div>
    </section>
  );
}
