"use client";

import { useAuth } from "@/context/AuthContext";
import EmployeeView from "./EmployeeView";

/** "My analytics": the signed-in person's own Employee 360. The server still checks that the id is theirs. */
export default function MyAnalyticsView() {
  const { user } = useAuth();
  if (!user) return null;
  return <EmployeeView employeeId={user.id} self />;
}
