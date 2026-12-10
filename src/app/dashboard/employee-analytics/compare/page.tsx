import { Suspense } from "react";
import RequireHead from "@/components/access/RequireHead";
import CompareView from "@/features/employee-analytics/CompareView";

export const metadata = { title: "Compare employees — Ogera CRM" };

export default function Page() {
  return (
    <RequireHead title="Compare employees">
      <Suspense fallback={null}>
        <CompareView />
      </Suspense>
    </RequireHead>
  );
}
