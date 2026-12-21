"use client";

/** Inbox | Broadcasts switch for the top bar of both WhatsApp pages. Only admin and manager see Broadcasts. */

import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { isHeadRole } from "@/lib/shared/roles";
import { SegmentedControl } from "@/components/ui";

export default function WhatsAppSwitch({ current }: { current: "inbox" | "broadcasts" }) {
  const router = useRouter();
  const { user } = useAuth();
  if (!isHeadRole(user?.role)) return null;
  return (
    <SegmentedControl
      label="WhatsApp section"
      value={current}
      onValueChange={(v) => router.push(v === "inbox" ? "/dashboard/whatsapp-inbox" : "/dashboard/whatsapp-broadcasts")}
      options={[{ value: "inbox", label: "Inbox" }, { value: "broadcasts", label: "Broadcasts" }]}
      className="w-auto"
    />
  );
}
