import { Suspense } from "react";
import RequireHead from "@/components/access/RequireHead";
import TeamView from "@/features/employee-analytics/TeamView";

export const metadata = { title: "Employee analytics — Ogera CRM" };

export default function EmployeeAnalyticsPage() {
  return (
    <RequireHead title="Employee analytics">
      <Suspense fallback={null}>
        <TeamView />
      </Suspense>
    </RequireHead>
  );
}
