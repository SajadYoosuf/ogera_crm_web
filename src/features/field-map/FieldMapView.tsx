"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { useAuth } from "@/context/AuthContext";
import { isHeadRole } from "@/lib/shared/roles";

const StaffLiveMap = dynamic(() => import("./StaffLiveMap"), {
  ssr: false,
  loading: () => (
    <div className="flex flex-1 items-center justify-center bg-navy-100/60" role="status" aria-label="Loading the map">
      <span className="size-6 animate-spin rounded-full border-2 border-navy-300 border-t-brand-600 motion-reduce:animate-none" />
    </div>
  ),
});

export default function FieldMapView() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const allowed = isHeadRole(user?.role);

  useEffect(() => {
    if (!isLoading && user && !allowed) router.replace("/dashboard");
  }, [allowed, isLoading, router, user]);

  if (isLoading || !user || !allowed) return null;

  const userId = Number(searchParams.get("userId"));
  const date = searchParams.get("date");

  // The map fills everything under the top bar, so the page itself never scrolls (a finger on the map moves the map).
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Field map</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>
      <StaffLiveMap initialUserId={Number.isInteger(userId) && userId > 0 ? userId : null} initialDate={date} />
    </div>
  );
}
