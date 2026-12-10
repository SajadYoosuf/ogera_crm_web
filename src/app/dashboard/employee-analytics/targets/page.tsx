import { Suspense } from "react";
import RequireHead from "@/components/access/RequireHead";
import TargetsView from "@/features/employee-analytics/TargetsView";

export const metadata = { title: "Targets — Ogera CRM" };

export default function Page() {
  return (
    <RequireHead title="Targets">
      <Suspense fallback={null}>
        <TargetsView />
      </Suspense>
    </RequireHead>
  );
}
