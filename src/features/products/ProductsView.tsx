"use client";

/**
 * /dashboard/products — the product catalogue. All staff can view it.
 * Admin and manager can add and edit (the table shows those actions only to them).
 */

import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { useAuth } from "@/context/AuthContext";
import { isHeadRole } from "@/lib/shared/roles";
import { useCanDo } from "@/hooks/usePermission";
import ProductsTable from "./components/ProductsTable";

export default function ProductsView() {
  const { user, token } = useAuth();
  const can = useCanDo();
  const canManage = isHeadRole(user?.role) && can("products", "create");

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Products</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-6">
        <ProductsTable token={token ?? ""} canManage={canManage} />
      </main>
    </div>
  );
}
