import type { ReactNode } from "react";

/** The layout of a Settings section: the main list on the left, adding on the right, full width. */
export default function SettingsColumns({ children, side }: { children: ReactNode; side: ReactNode }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="order-2 min-w-0 space-y-4 lg:order-1">{children}</div>
      <aside className="order-1 min-w-0 space-y-4 lg:sticky lg:top-[140px] lg:order-2">{side}</aside>
    </div>
  );
}

