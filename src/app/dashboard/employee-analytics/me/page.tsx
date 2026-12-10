import { Suspense } from "react";
import MyAnalyticsView from "@/features/employee-analytics/MyAnalyticsView";

export const metadata = { title: "My analytics — Ogera CRM" };

export default function MyAnalyticsPage() {
  return (
    <Suspense fallback={null}>
      <MyAnalyticsView />
    </Suspense>
  );
}
