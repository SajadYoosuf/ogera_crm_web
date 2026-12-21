import { CalendarCheck, ChartColumn, FileText, Receipt, Handshake, LayoutDashboard, LifeBuoy, MapPin, MessageCircle, Package, Settings, ShoppingBag, SquareCheckBig, TrendingUp, UserCheck, UserPlus, Users, Wallet, type LucideIcon } from "lucide-react";
import { isLeadHead } from "@/lib/shared/roles";

export type NavGroupKey = "overview" | "sales" | "work" | "team" | "footer";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  group: NavGroupKey;
  /** Hidden unless the person has this (resource, action) permission. Admin always passes. */
  permission?: [resource: string, action: string];
}

/** Group titles. "overview" and "footer" have no heading. */
export const NAV_GROUPS: Array<{ key: NavGroupKey; title?: string }> = [
  { key: "overview" },
  { key: "sales", title: "Sales" },
  { key: "work", title: "Work" },
  { key: "team", title: "Team" },
];

/** Entries only admin and manager see. Everything else is open to every signed-in person; the server checks each action. */
const HEAD_ONLY = new Set(["employees", "field-map", "attendance", "expenses", "performance", "reports"]);
/** Entries only staff roles see. */
const STAFF_ONLY = new Set(["my-expenses"]);

/**
 * The order follows a customer's journey: a lead is someone who has not bought yet, a contact is a lead
 * that converted, a deal tracks a contact toward a sale, then the quotation and the sale itself.
 */
export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "overview" },
  { id: "leads", label: "Leads", href: "/dashboard/leads", icon: UserPlus, group: "sales" },
  { id: "contacts", label: "Contacts", href: "/dashboard/contacts", icon: UserCheck, group: "sales" },
  { id: "pipeline", label: "Deals", href: "/dashboard/pipeline", icon: Handshake, group: "sales" },
  { id: "quotations", label: "Quotations", href: "/dashboard/quotations", icon: FileText, group: "sales" },
  { id: "sales", label: "Sales", href: "/dashboard/sales", icon: ShoppingBag, group: "sales" },
  { id: "invoices", label: "Invoices", href: "/dashboard/invoices", icon: Receipt, group: "sales", permission: ["invoices", "read"] },
  { id: "products", label: "Products", href: "/dashboard/products", icon: Package, group: "sales" },
  { id: "tasks", label: "Tasks", href: "/dashboard/tasks", icon: SquareCheckBig, group: "work" },
  { id: "whatsapp-inbox", label: "WhatsApp", href: "/dashboard/whatsapp-inbox", icon: MessageCircle, group: "work" },
  { id: "tickets", label: "Support", href: "/dashboard/tickets", icon: LifeBuoy, group: "work" },
  { id: "my-expenses", label: "My Expenses", href: "/dashboard/my-expenses", icon: Wallet, group: "work" },
  { id: "performance", label: "Performance", href: "/dashboard/performance", icon: TrendingUp, group: "team" },
  { id: "reports", label: "Reports", href: "/dashboard/reports", icon: ChartColumn, group: "team" },
  { id: "employees", label: "Employees", href: "/dashboard/employees", icon: Users, group: "team" },
  { id: "attendance", label: "Attendance", href: "/dashboard/attendance", icon: CalendarCheck, group: "team" },
  { id: "field-map", label: "Field map", href: "/dashboard/field-map", icon: MapPin, group: "team" },
  { id: "expenses", label: "Expenses", href: "/dashboard/expenses", icon: Wallet, group: "team" },
  { id: "settings", label: "Settings", href: "/dashboard/settings", icon: Settings, group: "footer" },
];

export function visibleNavItems(user: { role?: string } | null | undefined, canDo?: (resource: string, action: string) => boolean): NavItem[] {
  const head = isLeadHead(user);
  return NAV_ITEMS.filter((item) => {
    if (HEAD_ONLY.has(item.id) && !head) return false;
    if (STAFF_ONLY.has(item.id) && head) return false;
    if (item.permission && canDo && !canDo(item.permission[0], item.permission[1])) return false;
    return true;
  });
}

export function isActivePath(pathname: string, href: string): boolean {
  // A contact's quotations live under /dashboard/contacts/:id/quotations but belong to Quotations in the menu.
  if (/^\/dashboard\/contacts\/[^/]+\/quotations/.test(pathname)) return href === "/dashboard/quotations";
  return href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
}
