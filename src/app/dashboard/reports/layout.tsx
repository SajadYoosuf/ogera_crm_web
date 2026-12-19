import RequireHead from "@/components/access/RequireHead";

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return <RequireHead title="Reports">{children}</RequireHead>;
}
