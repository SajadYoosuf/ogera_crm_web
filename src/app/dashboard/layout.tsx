import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import AuthGate from "@/components/AuthGate";
import DashboardSidebar from "@/components/DashboardSidebar";

const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: "Ogera CRM Dashboard",
  description: "Ogera CRM sales operations portal",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${dmSans.className} flex h-screen bg-[radial-gradient(circle_at_0%_0%,#E7F5EE_0%,transparent_42%),radial-gradient(circle_at_100%_100%,#E0F2FE_0%,transparent_40%),#F4F4FA]`}>
      <AuthGate>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[1100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#0E4D3A] focus:shadow-lg focus:outline-2 focus:outline-[#0E4D3A]"
        >
          Skip to content
        </a>
        <DashboardSidebar />
        <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col min-w-0 overflow-y-auto overflow-x-hidden focus:outline-none">{children}</main>
      </AuthGate>
    </div>
  );
}
