import type { ReactNode } from "react";
import RequireHead from "@/components/access/RequireHead";

/** Employees is for admin and manager. */
export default function Layout({ children }: { children: ReactNode }) {
  return <RequireHead title="Employees">{children}</RequireHead>;
}
