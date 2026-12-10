"use client";

import Link from "next/link";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";

/** The Reports landing page: one card per report category. Add new categories to CATEGORIES. */
const CATEGORIES = [
  {
    href: "/dashboard/reports/leads",
    title: "Lead Report",
    description: "How many enquiries came in, where each one stands now, who is handling it, and when it was contacted, converted or lost.",
    fields: ["Status", "Source", "Employee", "First contact", "Converted / Lost"],
    icon: <path d="M4 4h16v12H5.2L4 17.2zM8 9h8M8 12h5" />,
  },
  {
    href: "/dashboard/reports/sales",
    title: "Sales Report",
    description: "How many deals were won, how much business came in, how many are still pending, and why the lost ones were lost.",
    fields: ["Deal value", "Status", "Sales stage", "Closing dates", "Final amount", "Lost reason"],
    icon: <path d="M3 17l5-5 4 4 8-9M15 7h5v5" />,
  },
  {
    href: "/dashboard/reports/revenue",
    title: "Revenue Report",
    description: "How much was invoiced, how much has actually been received, what is still to collect, and what was refunded.",
    fields: ["Invoice amount", "Paid amount", "Balance due", "Payment status", "Method", "Refunded"],
    icon: <path d="M12 3v18M16.5 7.5C16 6 14.3 5 12 5c-2.5 0-4 1.2-4 2.8 0 4 8.5 1.8 8.5 6.2 0 1.7-1.7 3-4.5 3-2.6 0-4.4-1.1-5-2.8" />,
  },
  {
    href: "/dashboard/reports/employee-performance",
    title: "Employee Performance Report",
    description: "Which employee is working well: leads handled, follow-ups done and pending, conversions and the sales value each one brought in.",
    fields: ["Assigned leads", "Contacted", "Follow-ups", "Converted", "Conversion rate", "Sales value"],
    icon: <path d="M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-2a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8" />,
  },
  {
    href: "/dashboard/reports/lead-sources",
    title: "Lead Source Report",
    description: "Which channels bring leads, and which of them are contacted, converted and turn into sales.",
    fields: ["Leads per source", "Contacted", "Converted", "Conversion rate", "First reply", "Sales value"],
    icon: <path d="M3 5h18l-7 8v6l-4-2v-4z" />,
  },
  {
    href: "/dashboard/reports/products",
    title: "Product Report",
    description: "Which products draw the most leads, how many get quoted and sold, and which variants people ask for.",
    fields: ["Leads per product", "Quoted", "Sold", "Conversion rate", "Variants", "Sales value"],
    icon: <path d="M21 8l-9-5-9 5v8l9 5 9-5V8zM3.3 7.5L12 12.5l8.7-5M12 22V12.5" />,
  },
  {
    href: "/dashboard/reports/tasks",
    title: "Task Report",
    description: "Which follow-up tasks are done, overdue or still waiting, how many were finished on time, and who is keeping up.",
    fields: ["Completed", "Overdue", "Pending", "On-time rate", "Priority", "Per employee"],
    icon: <path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />,
  },
];

export default function ReportsHome() {
  return (
    <div className="relative flex flex-1 flex-col bg-[#F2F7F4]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Reports</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <NavbarUserSection />
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1400px] p-4 sm:px-7 sm:py-6">
        <p className="max-w-2xl text-sm text-[#6B7080]">Pick a report. Filter it by date and employee, then download it as a PDF.</p>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {CATEGORIES.map((category) => (
            <li key={category.href}>
              <Link
                href={category.href}
                className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white p-6 ring-1 ring-[#DCE6E0] transition-all hover:-translate-y-0.5 hover:ring-2 hover:ring-[#0E7A4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#E7F5EE] transition-transform group-hover:scale-125 motion-reduce:transition-none" aria-hidden="true" />
                <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0B3D2E] text-[#CFF0DE]">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{category.icon}</svg>
                </span>
                <h2 className="relative mt-4 font-['Sora',system-ui,sans-serif] text-[17px] font-bold text-[#1A1C21]">{category.title}</h2>
                <p className="relative mt-1.5 text-[13px] leading-relaxed text-[#6B7080]">{category.description}</p>
                <ul className="relative mt-4 flex flex-wrap gap-1.5">
                  {category.fields.map((field) => (
                    <li key={field} className="rounded-full bg-[#EEF6F1] px-2.5 py-1 text-[11px] font-semibold text-[#0B3D2E]">{field}</li>
                  ))}
                </ul>
                <span className="relative mt-5 inline-flex items-center gap-1 text-[13px] font-semibold text-[#0E7A4F]">
                  Open report
                  <svg className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
