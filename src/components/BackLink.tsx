import Link from "next/link";

/**
 * Back link for second-level pages (a record's detail, a "new" form, an edit form).
 * Sits in its own row directly under the top bar, aligned with the page content, so the top bar keeps only the title.
 */
export default function BackLink({ href, label, sticky = false }: { href: string; label: string; sticky?: boolean }) {
  return (
    <div className={sticky ? "sticky top-[70px] z-10 border-b border-navy-100 bg-white/90 px-4 py-2 backdrop-blur-xl sm:top-[72px] sm:px-7" : "px-4 pt-4 sm:px-7 sm:pt-5"}>
      <Link
        href={href}
        className="group relative -ml-1 inline-flex min-h-9 before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-['']  items-center gap-2 rounded-control pr-2 text-sm font-medium text-navy-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
      >
        <span className="flex size-7 items-center justify-center rounded-full border border-navy-200 bg-white text-navy-600 shadow-card transition-colors group-hover:border-brand-200 group-hover:bg-brand-50 group-hover:text-brand-700">
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </span>
        {label}
      </Link>
    </div>
  );
}
