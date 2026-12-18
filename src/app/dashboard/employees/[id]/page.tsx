"use client";

import { use } from "react";
import EmployeeDetailView from "@/features/employees/EmployeeDetailView";

export default function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <EmployeeDetailView key={id} id={Number(id)} />;
}
