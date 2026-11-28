"use client";

/** The right panel for a conversation with no lead: a contact, or a number we do not know yet. */

import Link from "next/link";
import type { Conversation } from "./components/types";

export default function ContactInfoPanel({ conversation }: { conversation: Conversation }) {
  const isContact = conversation.contact_id !== null;
  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="break-words text-base font-bold text-[#1A1C21]">{conversation.contact.name}</p>
        <a href={`tel:${conversation.contact.phone}`} className="text-sm text-[#0E4D3A] hover:underline">{conversation.contact.phone}</a>
      </div>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-2"><dt className="text-[#6B7080]">Linked to</dt><dd className="font-medium text-[#1A1C21]">{isContact ? "Contact" : "Nothing yet"}</dd></div>
        {isContact && (
          <div className="flex justify-between gap-2"><dt className="text-[#6B7080]">Assigned to</dt><dd className="font-medium text-[#1A1C21]">{conversation.owner_name ?? "Unassigned"}</dd></div>
        )}
      </dl>
      {isContact && (
        <Link href="/dashboard/contacts" className="inline-flex h-9 items-center rounded-lg border border-[#DEE1E5] px-3 text-sm font-semibold text-[#1A1C21] hover:bg-[#F3F3F5]">
          Open contacts
        </Link>
      )}
    </div>
  );
}
