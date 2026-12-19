import { Suspense } from "react";
import TaskReportView from "@/features/reports/TaskReportView";

export const metadata = { title: "Task Report — Ogera CRM" };

// The filters live in the URL, which needs a Suspense boundary.
export default function TaskReportPage() {
  return (
    <Suspense fallback={null}>
      <TaskReportView />
    </Suspense>
  );
}
