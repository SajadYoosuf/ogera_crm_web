"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/context/AuthContext";
import { getInboxUnreadCount, INBOX_UNREAD_EVENT } from "@/features/whatsapp-inbox/api";
import { listLeadTasks } from "@/lib/api/interactions";
import { TASKS_CHANGED_EVENT } from "@/features/tasks/hooks/useLeadTasks";
import { isLeadHead } from "@/lib/shared/roles";

const UNREAD_POLL_MS = 30_000;

interface SessionUser { name: string; email: string; role: string; }

interface MenuItem {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
  category: "MAIN" | "ADMIN" | "FOOTER";
}

/** Menu entries only admin and manager see. Everything else is open to every signed-in person; the server checks each action. */
const HEAD_ONLY_MENU = new Set(["employees", "field-map", "attendance", "expenses", "performance", "employee-analytics", "reports"]);

/** Menu entries only non-head (staff) roles see. */
const STAFF_ONLY_MENU = new Set(["my-expenses", "my-analytics"]);

const menuItems: MenuItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    category: "MAIN",
    icon: (
      <path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z" />
    ),
  },
  {
    id: "contacts",
    label: "Contacts",
    href: "/dashboard/contacts",
    category: "MAIN",
    icon: (
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6" />
    ),
  },
  {
    id: "pipeline",
    label: "Opportunities",
    href: "/dashboard/pipeline",
    category: "MAIN",
    icon: (
      <>
        <rect x="3" y="3" width="4" height="18" rx="1" />
        <rect x="10" y="3" width="4" height="13" rx="1" />
        <rect x="17" y="3" width="4" height="8" rx="1" />
      </>
    ),
  },
  {
    id: "leads",
    label: "Leads",
    href: "/dashboard/leads",
    category: "MAIN",
    icon: (
      <path d="M5 12h14M12 5l7 7-7 7" />
    ),
  },
  {
    id: "products",
    label: "Products",
    href: "/dashboard/products",
    category: "MAIN",
    icon: (
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" />
    ),
  },
  {
    id: "sales",
    label: "Sales",
    href: "/dashboard/sales",
    category: "MAIN",
    icon: (
      <>
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0" />
      </>
    ),
  },
  {
    id: "quotations",
    label: "Quotations",
    href: "/dashboard/quotations",
    category: "MAIN",
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M9 21V9" />
      </>
    ),
  },
  {
    id: "tasks",
    label: "Tasks",
    href: "/dashboard/tasks",
    category: "MAIN",
    icon: (
      <>
        <path d="M9 11l3 3 8-8" />
        <path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" />
      </>
    ),
  },
  {
    id: "tickets",
    label: "Support",
    href: "/dashboard/tickets",
    category: "MAIN",
    icon: (
      <>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </>
    ),
  },
  {
    id: "whatsapp-inbox",
    label: "WhatsApp",
    href: "/dashboard/whatsapp-inbox",
    category: "MAIN",
    icon: (
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    ),
  },
  {
    id: "field-map",
    label: "Field map",
    href: "/dashboard/field-map",
    category: "ADMIN",
    icon: (
      <>
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </>
    ),
  },
  {
    id: "attendance",
    label: "Attendance",
    href: "/dashboard/attendance",
    category: "ADMIN",
    icon: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4" />
      </>
    ),
  },
  {
    id: "employees",
    label: "Employees",
    href: "/dashboard/employees",
    category: "ADMIN",
    icon: (
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
    ),
  },
  {
    id: "expenses",
    label: "Expenses",
    href: "/dashboard/expenses",
    category: "ADMIN",
    icon: (
      <path d="M12 2v20M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6" />
    ),
  },
  {
    id: "performance",
    label: "Performance",
    href: "/dashboard/performance",
    category: "ADMIN",
    icon: (
      <>
        <path d="M2 12l4-4 3 2.5 3-5L15 8" />
        <path d="M2 20h16" />
      </>
    ),
  },
  {
    id: "employee-analytics",
    label: "Employee Analytics",
    href: "/dashboard/employee-analytics",
    category: "ADMIN",
    icon: (
      <>
        <path d="M3 3v18h18" />
        <path d="M7 15l4-4 3 3 5-6" />
      </>
    ),
  },
  {
    id: "reports",
    label: "Reports",
    href: "/dashboard/reports",
    category: "ADMIN",
    icon: (
      <>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5M9 17v-3M12 17v-6M15 17v-4" />
      </>
    ),
  },
  {
    id: "my-analytics",
    label: "My Analytics",
    href: "/dashboard/employee-analytics/me",
    category: "MAIN",
    icon: (
      <>
        <path d="M3 3v18h18" />
        <path d="M7 15l4-4 3 3 5-6" />
      </>
    ),
  },
  {
    id: "my-expenses",
    label: "My Expenses",
    href: "/dashboard/my-expenses",
    category: "MAIN",
    icon: (
      <path d="M12 2v20M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6" />
    ),
  },
  {
    id: "settings",
    label: "Settings",
    href: "/dashboard/settings",
    category: "FOOTER",
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </>
    ),
  },
];

const categories = [
  { key: "MAIN" as const },
  { key: "ADMIN" as const },
];

const SIDEBAR_STORAGE_KEY = "ogera-sidebar-collapsed";
const SIDEBAR_EVENT = "ogera-sidebar-change";

function subscribeSidebar(onChange: () => void) {
  window.addEventListener(SIDEBAR_EVENT, onChange);
  return () => window.removeEventListener(SIDEBAR_EVENT, onChange);
}

function readCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function setCollapsed(value: boolean) {
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, value ? "1" : "0");
  } catch {
    // Storage can be blocked; the collapse still applies for this page view.
  }
  window.dispatchEvent(new Event(SIDEBAR_EVENT));
}

export default function DashboardSidebar() {
  const { user, token, clearSession } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [unreadWa, setUnreadWa] = useState(0);
  const [overdueTasks, setOverdueTasks] = useState(0);
  // Desktop only: collapsed shows an icon rail. Mobile always uses the full drawer.
  const collapsed = useSyncExternalStore(subscribeSidebar, readCollapsed, () => false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setIsMobileMenuOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const handleToggleMobileMenu = () => {
      setIsMobileMenuOpen((prev) => !prev);
    };
    window.addEventListener("toggleMobileMenu", handleToggleMobileMenu);
    return () => window.removeEventListener("toggleMobileMenu", handleToggleMobileMenu);
  }, []);

  // WhatsApp unread badge: poll while the tab is visible; the inbox page also pings on read/send.
  useEffect(() => {
    if (!token) return;
    const load = () => { void getInboxUnreadCount(token).then((r) => setUnreadWa(r.count)).catch(() => undefined); };
    const first = window.setTimeout(load, 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") load(); }, UNREAD_POLL_MS);
    window.addEventListener(INBOX_UNREAD_EVENT, load);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener(INBOX_UNREAD_EVENT, load);
    };
  }, [token]);

  // Overdue follow-ups badge on Tasks: poll while visible; the Tasks page pings after every change.
  useEffect(() => {
    if (!token) return;
    const load = () => {
      void listLeadTasks(token, { bucket: "overdue", limit: 1 }).then((r) => setOverdueTasks(r.summary.overdue)).catch(() => undefined);
    };
    const first = window.setTimeout(load, 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") load(); }, UNREAD_POLL_MS * 4);
    window.addEventListener(TASKS_CHANGED_EVENT, load);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener(TASKS_CHANGED_EVENT, load);
    };
  }, [token]);

  const visibleMenuItems = menuItems.filter((item) => {
    if (HEAD_ONLY_MENU.has(item.id) && !isLeadHead(user)) return false;
    if (STAFF_ONLY_MENU.has(item.id) && isLeadHead(user)) return false;
    return true;
  });

  function logout() {
    clearSession();
    router.push("/");
  }

  const isActiveItem = (href: string) => href === "/dashboard" ? pathname === "/dashboard" : pathname === href || pathname.startsWith(`${href}/`);

  // Design: the active item is a bordered white card on the white rail; the rest are plain rows.
  const renderLink = (item: MenuItem) => {
    const isActive = isActiveItem(item.href);
    return (
      <Link
        key={item.id}
        href={item.href}
        onClick={() => setIsMobileMenuOpen(false)}
        aria-current={isActive ? "page" : undefined}
        title={collapsed ? item.label : undefined}
        aria-label={collapsed ? item.label : undefined}
        className={`relative flex h-11 items-center gap-2.5 rounded-[8px] px-2.5 text-sm transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] lg:h-10 ${collapsed ? "lg:justify-center lg:px-0" : ""} ${
          isActive
            ? "border border-[#9ED8B8] bg-white/85 font-semibold text-[#1A1C21] shadow-[0_4px_16px_rgba(31,38,135,0.08)]"
            : "text-[#4B5060] hover:bg-white/60 hover:text-[#1A1C21]"
        }`}
      >
        <svg className={`h-[18px] w-[18px] shrink-0 ${isActive ? "text-[#0E4D3A]" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {item.icon}
        </svg>
        <span className={`truncate ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>
        {item.id === "whatsapp-inbox" && unreadWa > 0 && (
          <span
            aria-label={`${unreadWa} conversations with unread messages`}
            className={`ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#25D366] px-1 text-[10px] font-bold text-white ${collapsed ? "lg:absolute lg:right-1 lg:top-1 lg:h-2.5 lg:min-w-0 lg:w-2.5 lg:p-0 lg:text-[0px]" : ""}`}
          >
            {unreadWa > 99 ? "99+" : unreadWa}
          </span>
        )}
        {item.id === "tasks" && overdueTasks > 0 && (
          <span
            aria-label={`${overdueTasks} overdue follow-ups`}
            className={`ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ${collapsed ? "lg:absolute lg:right-1 lg:top-1 lg:h-2.5 lg:min-w-0 lg:w-2.5 lg:p-0 lg:text-[0px]" : ""}`}
          >
            {overdueTasks > 99 ? "99+" : overdueTasks}
          </span>
        )}
      </Link>
    );
  };

  return (
    <>
      {/* Mobile hamburger: fixed top-left, only shown when the drawer is closed */}
      {!isMobileMenuOpen && (
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(true)}
          className="fixed top-[13px] left-4 z-[1000] lg:hidden flex size-11 items-center justify-center text-slate-700 rounded-xl bg-white/90 shadow-sm hover:bg-gray-100 active:scale-95 transition-[transform,background-color] duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
          aria-label="Open menu"
          aria-expanded={isMobileMenuOpen}
          aria-controls="dashboard-sidebar"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      )}

      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-[999]" onClick={() => setIsMobileMenuOpen(false)} />
      )}

      <aside
        id="dashboard-sidebar"
        aria-label="Main navigation"
        className={`fixed top-0 left-0 h-dvh w-[248px] ${collapsed ? "lg:w-[72px]" : "lg:w-[248px]"} bg-white text-[#4B5060] z-[1001] flex flex-col border-r border-gray-200 shadow-[0_8px_32px_rgba(31,38,135,0.10)] lg:shadow-none transition-[transform,width,visibility] duration-300 motion-reduce:transition-none lg:translate-x-0 lg:visible ${isMobileMenuOpen ? "translate-x-0 visible" : "-translate-x-full invisible"}`}
      >
        {/* Brand row: Ogera logo with the CRM label, centred. The mobile close button sits in the corner. */}
        <div className={`relative flex shrink-0 items-center px-4 pb-2.5 pt-5 ${collapsed ? "lg:px-2" : ""}`}>
          <Link href="/dashboard" onClick={() => setIsMobileMenuOpen(false)} className={`flex items-center gap-2.5 px-1.5 py-0.5 ${collapsed ? "lg:hidden" : ""}`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#0E4D3A]">
              <Image src="/images/ogera-login-logo.png" alt="Ogera logo" width={22} height={17} className="block h-[17px] w-[22px] object-contain" />
            </span>
            <span className="text-base font-bold tracking-[-0.01em] text-[#1A1C21]" style={{ fontFamily: "'Sora', 'DM Sans', sans-serif" }}>Ogera CRM</span>
          </Link>
          <button type="button" onClick={() => setIsMobileMenuOpen(false)} className="absolute right-2.5 top-2.5 lg:hidden flex size-11 items-center justify-center text-slate-500 rounded-lg hover:bg-white/60 hover:text-slate-800 transition-[transform,background-color] duration-150 motion-reduce:transition-none active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]" aria-label="Close menu">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Menu */}
        <nav aria-label="Primary" className={`flex-1 overflow-y-auto overflow-x-hidden px-3.5 pt-4 pb-4 ${collapsed ? "lg:px-2" : ""}`}>
          {categories.map((cat, index) => {
            const items = visibleMenuItems.filter((item) => item.category === cat.key);
            if (items.length === 0) return null;
            return (
              <div key={cat.key}>
                {index > 0 && <div className="my-3 h-px bg-[#E7E7EA] mx-1" aria-hidden="true" />}
                <div className="space-y-1">
                  {items.map(renderLink)}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Desktop collapse handle: a small round button centred on the right edge, half inside and half outside */}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex absolute top-[13px] -right-[19px] z-10 items-center justify-center w-[38px] h-[38px] rounded-full bg-white border border-gray-200 text-gray-500 shadow-sm hover:text-[#0E4D3A] hover:border-[#9ED8B8] transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={collapsed ? "m9 6 6 6-6 6" : "m15 6-6 6 6 6"} />
          </svg>
        </button>

        {/* Footer: Log out (notifications live in the dashboard header) */}
        <div className="shrink-0 space-y-1 px-3.5 pb-4">
          {visibleMenuItems.filter((item) => item.category === "FOOTER").map(renderLink)}
          <button
            type="button"
            onClick={logout}
            title={collapsed ? "Log Out" : undefined}
            aria-label={collapsed ? "Log Out" : undefined}
            className={`flex h-11 w-full items-center gap-2.5 rounded-[8px] px-2.5 text-sm font-medium text-rose-600 transition-colors duration-150 motion-reduce:transition-none hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 lg:h-10 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}
          >
            <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 17v1.5A1.5 1.5 0 0 1 13.5 20h-7A1.5 1.5 0 0 1 5 18.5v-13A1.5 1.5 0 0 1 6.5 4h7A1.5 1.5 0 0 1 15 5.5V7" />
              <path d="M10 12h10m0 0-3-3m3 3-3 3" />
            </svg>
            <span className={collapsed ? "lg:hidden" : ""}>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Desktop offset spacer: follows the sidebar width */}
      <div className={`hidden lg:block shrink-0 transition-[width] duration-300 ${collapsed ? "lg:w-[72px]" : "lg:w-[248px]"}`} />
    </>
  );
}
