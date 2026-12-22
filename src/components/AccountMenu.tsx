"use client";

import { ChevronDown, LogOut, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { DropdownMenu, toast } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";

/**
 * The signed-in person, top right on every page: an avatar that opens a menu with Settings and Log out.
 * It is here, not only in the sidebar, so signing out is one tap away on a phone too.
 */
export default function AccountMenu() {
  const { user, clearSession } = useAuth();
  const router = useRouter();
  const name = user?.name || "Ogera user";
  const role = (user?.role ?? "staff").replaceAll("_", " ");
  return (
    <DropdownMenu
      label="Account"
      items={[
        { key: "who", label: <span className="block min-w-0 leading-tight"><span className="block truncate font-medium text-navy-900">{name}</span><span className="block truncate text-[13px] capitalize text-navy-500">{role}</span></span>, onSelect: () => router.push("/dashboard/settings") },
        { key: "sep", separator: true },
        { key: "settings", label: "Settings", icon: <Settings className="size-4 text-navy-500" />, onSelect: () => router.push("/dashboard/settings") },
        { key: "logout", label: "Log out", icon: <LogOut className="size-4" />, danger: true, onSelect: () => { clearSession(); toast.success("You have been logged out."); router.push("/"); } },
      ]}
      trigger={
        <button type="button" aria-label={`Account menu for ${name}`} className="tap group flex h-11 items-center gap-2 rounded-control pr-1 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:h-9">
          <span className="flex size-9 items-center justify-center rounded-full bg-brand-gradient text-sm font-semibold text-white shadow-brand sm:size-8">{name.charAt(0).toUpperCase()}</span>
          <ChevronDown className="hidden size-4 text-navy-500 transition-colors group-hover:text-navy-800 sm:block" aria-hidden="true" />
        </button>
      }
    />
  );
}
