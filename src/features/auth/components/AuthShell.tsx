/**
 * The frame both sign-in pages share: the form on the left, where the eye and the thumb go first, and a dark
 * Ogera panel on large screens. Phones get the form alone.
 */

import Image from "next/image";
import type { ReactNode } from "react";

export function AuthShell({ children, panel, corner, copyright, logoAlt = "Ogera logo", lang, titleId }: {
  children: ReactNode;
  /** What fills the dark panel on large screens. */
  panel: ReactNode;
  /** Top right of the form column, e.g. the language switch. */
  corner?: ReactNode;
  copyright: string;
  logoAlt?: string;
  lang?: string;
  titleId: string;
}) {
  return (
    <main lang={lang} aria-labelledby={titleId} className="grid min-h-dvh grid-cols-1 bg-white lg:grid-cols-2">
      <div className="flex min-w-0 flex-col px-5 py-5 sm:px-10">
        <div className="flex items-center justify-between gap-3">
          <p translate="no" className="flex items-center gap-2.5 text-[17px] font-semibold text-navy-900">
            <span className="grid size-10 place-items-center rounded-control bg-white shadow-card ring-1 ring-navy-100">
              <Image src="/images/ogera-symbol.png" alt={logoAlt} width={26} height={17} priority className="h-auto w-[26px]" />
            </span>
            Ogera CRM
          </p>
          {corner}
        </div>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <p className="text-center text-xs text-navy-500">{copyright}</p>
      </div>

      <aside className="hidden min-w-0 p-3 lg:flex">
        <div className="flex w-full items-center justify-center rounded-dialog bg-gradient-to-br from-navy-900 via-navy-800 to-brand-800 p-10 text-white">
          <div className="w-full max-w-md">{panel}</div>
        </div>
      </aside>
    </main>
  );
}
