import type { Metadata } from "next";
import AuthGate from "@/components/AuthGate";
import DashboardSidebar from "@/components/DashboardSidebar";
import CommandPalette from "@/components/nav/CommandPalette";
import InstallPrompt from "@/components/InstallPrompt";

export const metadata: Metadata = {
  title: "Ogera CRM Dashboard",
  description: "Ogera CRM sales operations portal",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh bg-app-mesh pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
      <AuthGate>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[1100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-navy-800 focus:shadow-lg focus:outline-2 focus:outline-brand-600"
        >
          Skip to content
        </a>
        <DashboardSidebar />
        <CommandPalette />
        <InstallPrompt />
        <main id="main-content" tabIndex={-1} className="relative flex-1 flex flex-col min-w-0 overflow-y-auto overflow-x-hidden pb-[env(safe-area-inset-bottom)] focus:outline-none">{children}</main>
      </AuthGate>
    </div>
  );
}
