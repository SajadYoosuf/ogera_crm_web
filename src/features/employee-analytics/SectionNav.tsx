"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";

const LINKS = [
  { href: "/dashboard/employee-analytics", label: "Team", exact: true },
  { href: "/dashboard/employee-analytics/compare", label: "Compare" },
  { href: "/dashboard/employee-analytics/leaderboard", label: "Leaderboard" },
  { href: "/dashboard/employee-analytics/targets", label: "Targets" },
];

/** Sub-navigation for the section. Only managers have a team to move between, so staff see no bar at all. */
export default function SectionNav() {
  const { user } = useAuth();
  const path = usePathname();
  if (!isLeadHead(user)) return null;
  // An employee page belongs to Team: that is where the list is.
  const active = (l: (typeof LINKS)[number]) => (l.exact ? path === l.href || path.startsWith(`${l.href}/employee`) : path.startsWith(l.href));
  return (
    <nav aria-label="Employee analytics" className="border-b border-[#E7E7EA] bg-white">
      <div className="mx-auto max-w-[1400px] px-4 py-2.5 sm:px-7">
        <ul className="crm-segment w-full sm:w-max">
          {LINKS.map((l) => (
            <li key={l.href} className="flex flex-1">
              <Link href={l.href} aria-current={active(l) ? "page" : undefined} className="crm-segment-item">{l.label}</Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
