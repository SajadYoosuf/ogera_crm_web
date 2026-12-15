"use client";

import { useRouter } from "next/navigation";
import { Button, EmptyState, ErrorState } from "@/components/ui";
import type { ApiError } from "@/lib/api/auth";

/** Why the team could not be loaded, and what to do about it. */
export function TeamError({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  const router = useRouter();
  if (error.kind === "invalid_credentials") {
    return <EmptyState icon="alert" title="Session expired" description={error.message} action={<Button variant="primary" onClick={() => router.push("/")}>Sign in again</Button>} />;
  }
  if (error.kind === "forbidden") {
    return <EmptyState icon="alert" title="Access denied" description="Your account isn't allowed to view employees. Ask an admin to update your role." />;
  }
  const offline = error.kind === "offline" || error.kind === "network";
  return (
    <ErrorState
      title={error.kind === "offline" ? "You're offline" : offline ? "Can't reach the server" : "Couldn't load employees"}
      description={offline ? `${error.message} We'll reload automatically when you're back online.` : error.message}
      onRetry={onRetry}
    />
  );
}
