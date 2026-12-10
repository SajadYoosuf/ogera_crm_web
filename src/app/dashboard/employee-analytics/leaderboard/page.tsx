import { Suspense } from "react";
import RequireHead from "@/components/access/RequireHead";
import LeaderboardView from "@/features/employee-analytics/LeaderboardView";

export const metadata = { title: "Leaderboard — Ogera CRM" };

export default function Page() {
  return (
    <RequireHead title="Leaderboard">
      <Suspense fallback={null}>
        <LeaderboardView />
      </Suspense>
    </RequireHead>
  );
}
