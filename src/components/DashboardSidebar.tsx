"use client";

import { ChevronsLeft, ChevronsRight, ChevronsUpDown, LogOut, Menu, Settings as SettingsIcon, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { DropdownMenu, toast } from "@/components/ui";
import { NAV_GROUPS, isActivePath, visibleNavItems, type NavItem } from "@/components/nav/navItems";
import { useAuth } from "@/context/AuthContext";
import { getInboxUnreadCount, INBOX_UNREAD_EVENT } from "@/features/whatsapp-inbox/api";
import { listLeadTasks } from "@/lib/api/interactions";
import { TASKS_CHANGED_EVENT } from "@/features/tasks/hooks/useLeadTasks";

const UNREAD_POLL_MS = 30_000;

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

/** `activeHref` lets the dev style guide pin an active item; in the app the current URL decides. */
export default function DashboardSidebar({ activeHref }: { activeHref?: string } = {}) {
  const { user, token, clearSession, canDo } = useAuth();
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
    const handleToggleMobileMenu = () => setIsMobileMenuOpen((prev) => !prev);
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

  const items = visibleNavItems(user, canDo);

  function logout() {
    clearSession();
    toast.success("You have been logged out.");
    router.push("/");
  }

  const badgeFor = (item: NavItem): { count: number; label: string; className: string } | null => {
    if (item.id === "whatsapp-inbox" && unreadWa > 0) return { count: unreadWa, label: `${unreadWa} conversations with unread messages`, className: "bg-brand-600" };
    if (item.id === "tasks" && overdueTasks > 0) return { count: overdueTasks, label: `${overdueTasks} overdue follow-ups`, className: "bg-danger-600" };
    return null;
  };

  /**
   * Active item on desktop: it takes the page colour and runs to the sidebar edge with two inverse
   * corners, so the sidebar looks like it opens into the page. On phones (a drawer over a dimmed page)
   * it is a plain tinted row instead.
   */
  const NOTCH =
    "lg:mr-0 lg:rounded-l-xl lg:rounded-r-none lg:pr-5 " +
    // Each corner is a 16px box painted with a radial gradient: clear inside a quarter circle, page colour
    // outside it. A gradient scales cleanly at any zoom or device pixel ratio (the old box-shadow trick
    // showed small squares when the browser scaled the page to fit, as in tablet emulation).
    "lg:before:absolute lg:before:-top-4 lg:before:right-0 lg:before:size-4 lg:before:content-[''] lg:before:bg-[radial-gradient(circle_at_0_0,transparent_15.5px,var(--shell-canvas)_16px)] " +
    "lg:after:absolute lg:after:-bottom-4 lg:after:right-0 lg:after:size-4 lg:after:content-[''] lg:after:bg-[radial-gradient(circle_at_0_100%,transparent_15.5px,var(--shell-canvas)_16px)]";

  const renderLink = (item: NavItem) => {
    const isActive = isActivePath(activeHref ?? pathname, item.href);
    const badge = badgeFor(item);
    const Icon = item.icon;
    return (
      <Link
        key={item.id}
        href={item.href}
        onClick={() => setIsMobileMenuOpen(false)}
        aria-current={isActive ? "page" : undefined}
        title={collapsed ? item.label : undefined}
        aria-label={collapsed ? item.label : undefined}
        className={`relative mx-3 flex h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-300/80 motion-reduce:transition-none lg:h-10 lg:[@media(min-height:1000px)]:h-12 ${collapsed ? "lg:justify-center lg:px-0" : ""} ${
          isActive ? `bg-(--shell-canvas) font-semibold text-(--shell-active-fg) ${NOTCH}` : "text-(--shell-fg) hover:bg-(--shell-hover) hover:text-(--shell-fg-strong)"
        }`}
      >
        <Icon className={`size-[18px] shrink-0 ${isActive ? "text-(--shell-active-icon)" : "text-(--shell-icon)"}`} strokeWidth={isActive ? 2 : 1.75} aria-hidden="true" />
        <span className={`truncate ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>
        {badge && (
          <span
            role="status"
            aria-label={badge.label}
            className={`ml-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums text-white ${badge.className} ${collapsed ? "lg:absolute lg:right-1.5 lg:top-1 lg:size-2.5 lg:min-w-0 lg:p-0 lg:text-[0px]" : ""}`}
          >
            {badge.count > 99 ? "99+" : badge.count}
          </span>
        )}
      </Link>
    );
  };

  const initial = user?.name ? user.name.charAt(0).toUpperCase() : "U";
  const roleLabel = (user?.role ?? "staff").replaceAll("_", " ");

  return (
    <>
      {/* Mobile menu button: fixed top-left, only shown when the drawer is closed */}
      {!isMobileMenuOpen && (
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(true)}
          className="fixed left-[calc(1rem+env(safe-area-inset-left))] top-[calc(13px+env(safe-area-inset-top))] z-[46] flex size-11 items-center justify-center rounded-xl border border-navy-200 bg-white text-navy-700 shadow-xs transition-[transform,background-color] duration-150 hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 active:scale-95 motion-reduce:transition-none lg:hidden"
          aria-label="Open menu"
          aria-expanded={isMobileMenuOpen}
          aria-controls="dashboard-sidebar"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      )}

      {/* Mobile overlay */}
      {isMobileMenuOpen && <div className="fixed inset-0 z-[45] bg-navy-900/45 backdrop-blur-[2px] lg:hidden" onClick={() => setIsMobileMenuOpen(false)} />}

      <aside
        id="dashboard-sidebar"
        aria-label="Main navigation"
        className={`fixed left-0 top-0 z-[47] flex h-dvh w-[264px] flex-col max-lg:pb-[env(safe-area-inset-bottom)] max-lg:pl-[env(safe-area-inset-left)] max-lg:pt-[env(safe-area-inset-top)] bg-(--shell-bg) bg-[image:var(--shell-bg-image)] text-(--shell-fg) shadow-lg transition-[transform,width,visibility] duration-300 motion-reduce:transition-none lg:visible lg:translate-x-0 lg:shadow-none ${collapsed ? "lg:w-[76px]" : "lg:w-[264px]"} ${isMobileMenuOpen ? "visible translate-x-0" : "invisible -translate-x-full"}`}
      >
        {/* Brand */}
        <div className={`relative flex h-[72px] shrink-0 items-center px-5 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}>
          <Link href="/dashboard" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-300/80" aria-label="Ogera CRM home">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-(--shell-logo-bg)">
              <Image src="/images/ogera-login-logo.png" alt="" width={22} height={17} className="block h-[17px] w-[22px] object-contain" />
            </span>
            <span className={`text-[17px] font-semibold tracking-[-0.02em] text-(--shell-fg-strong) ${collapsed ? "lg:hidden" : ""}`}>Ogera CRM</span>
          </Link>
          <button type="button" onClick={() => setIsMobileMenuOpen(false)} className="absolute right-3 top-3.5 flex size-11 items-center justify-center rounded-lg text-(--shell-muted) transition-colors hover:bg-(--shell-hover) hover:text-(--shell-fg-strong) focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-300/80 lg:hidden" aria-label="Close menu">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {/* Menu: grouped by what the person is doing; items run to the sidebar edge so the active one can open into the page */}
        <nav aria-label="Primary" className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden pb-4 pt-1 [@media(min-height:1000px)]:justify-evenly [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {NAV_GROUPS.map((group, index) => {
            const groupItems = items.filter((item) => item.group === group.key);
            if (groupItems.length === 0) return null;
            return (
              <div key={group.key} className={index > 0 ? "mt-5 [@media(min-height:1000px)]:mt-0" : ""}>
                {group.title && (
                  <>
                    <p className={`mb-1.5 px-8 text-xs font-medium text-(--shell-muted) ${collapsed ? "lg:hidden" : ""}`}>{group.title}</p>
                    <div className={`mx-5 mb-2 hidden h-px bg-(--shell-border) ${collapsed ? "lg:block" : ""}`} aria-hidden="true" />
                  </>
                )}
                <div className="space-y-1">{groupItems.map(renderLink)}</div>
              </div>
            );
          })}
        </nav>

        {/* Desktop collapse handle */}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3.5 top-[29px] z-10 hidden size-7 items-center justify-center rounded-full border border-navy-200 bg-white text-navy-500 shadow-xs transition-colors hover:border-navy-300 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 lg:flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronsRight className="size-4" aria-hidden="true" /> : <ChevronsLeft className="size-4" aria-hidden="true" />}
        </button>

        {/* Footer: Settings and the signed-in person */}
        <div className="shrink-0 space-y-1 border-t border-(--shell-border) pb-3 pt-3">
          {items.filter((item) => item.group === "footer").map(renderLink)}
          <div className={`mx-3 flex items-center gap-1 ${collapsed ? "lg:mx-2 lg:flex-col" : ""}`}>
            <DropdownMenu
              align="start"
              label="Account"
              trigger={
                <button
                  type="button"
                  title={collapsed ? user?.name : undefined}
                  className={`flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-(--shell-hover) focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-300/80 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">{initial}</span>
                  <span className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}>
                    <span className="block truncate text-sm font-medium leading-5 text-(--shell-fg-strong)">{user?.name || "Ogera user"}</span>
                    <span className="block truncate text-[13px] capitalize leading-4 text-(--shell-muted)">{roleLabel}</span>
                  </span>
                  <ChevronsUpDown className={`size-4 shrink-0 text-(--shell-icon) ${collapsed ? "lg:hidden" : ""}`} aria-hidden="true" />
                </button>
              }
              items={[
                { key: "settings", label: "Settings", icon: <SettingsIcon className="size-4 text-navy-500" />, onSelect: () => router.push("/dashboard/settings") },
                { key: "sep", separator: true },
                { key: "logout", label: "Log out", icon: <LogOut className="size-4" />, danger: true, onSelect: logout },
              ]}
            />
            <button
              type="button" onClick={logout} aria-label="Log out" title="Log out"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl text-(--shell-icon) transition-colors hover:bg-(--shell-hover) hover:text-(--shell-fg-strong) focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-300/80"
            >
              <LogOut className="size-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Desktop offset spacer: follows the sidebar width */}
      <div className={`hidden shrink-0 transition-[width] duration-300 motion-reduce:transition-none lg:block ${collapsed ? "lg:w-[76px]" : "lg:w-[264px]"}`} />
    </>
  );
}
