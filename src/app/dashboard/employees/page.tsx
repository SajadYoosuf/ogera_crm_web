import { Suspense } from "react";
import EmployeesView from "@/features/employees/EmployeesView";

export default function EmployeesPage() {
  // The list reads ?q, ?role, ?branch, ?status and ?page, which needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <EmployeesView />
    </Suspense>
  );
}
