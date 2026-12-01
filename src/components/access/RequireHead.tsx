"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";

/**
 * Page gate for admin and manager only. Staff see a short notice instead of the page.
 * The server enforces the same rule; this only keeps staff from landing on a page they cannot use.
 */
export default function RequireHead({ title, children }: { title: string; children: ReactNode }) {
  const { user } = useAuth();
  if (!isLeadHead(user)) {
    return (
      <section className="mx-auto max-w-lg p-8 text-center" aria-labelledby="no-access-heading">
        <h1 id="no-access-heading" className="text-[18px] font-bold text-[#1A1C21]">You do not have access to {title.toLowerCase()}</h1>
        <p className="mt-2 text-[13px] text-[#5B5F6B]">Ask an admin or manager if you need this for your work.</p>
        <a href="/dashboard" className="mt-5 inline-flex h-11 items-center rounded-[8px] border border-[#E1E1E6] px-4 text-sm font-semibold text-[#0E4D3A] hover:bg-[#F3F3F5]">Back to dashboard</a>
      </section>
    );
  }
  return <>{children}</>;
}
