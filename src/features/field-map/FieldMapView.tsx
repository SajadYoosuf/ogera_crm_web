"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { isHeadRole } from "@/lib/shared/roles";

const StaffLiveMap = dynamic(() => import("./StaffLiveMap"), {
  ssr: false,
  loading: () => <p className="p-6 text-sm text-gray-500">Loading map…</p>,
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

  return (
    <main className="flex min-h-full flex-col gap-4 bg-[#F3F6F4] px-4 pb-6 pt-5 text-[#1A1C21] sm:px-6 lg:px-7">
      <header>
        <h1 className="text-xl font-bold tracking-[-0.01em]">Field map</h1>
        <p className="mt-0.5 text-[12.5px] text-[#6B7080]">Live field staff positions and each day&apos;s route and activity</p>
      </header>
      <StaffLiveMap initialUserId={Number.isInteger(userId) && userId > 0 ? userId : null} initialDate={date} />
    </main>
  );
}
