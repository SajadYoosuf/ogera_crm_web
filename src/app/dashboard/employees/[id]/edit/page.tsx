"use client";

import FreshForm from "@/components/FreshForm";
import { use } from "react";
import EmployeeFormView from "@/features/employees/EmployeeFormView";

export default function EditEmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <FreshForm><EmployeeFormView key={id} id={Number(id)} /></FreshForm>;
}
