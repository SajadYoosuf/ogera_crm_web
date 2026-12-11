"use client";

import { useRouter } from "next/navigation";
import { useContactEditor } from "@/features/contacts/hooks/useContactEditor";
import type { ContactFieldDefinition, LeadSource } from "@/features/contacts/api/contacts";
import type { Contact } from "@/features/contacts/utils";

type Options = {
  leadSources: LeadSource[];
  consumerFields?: ContactFieldDefinition[];
  partnerFields?: ContactFieldDefinition[];
  /** Reloads the screen (list or board). Runs after a save or delete, and when the detail modal closes. */
  onChanged: () => Promise<void> | void;
};

/**
 * Edit and delete state for one contact, and opening its page. The Contacts list and the Pipeline board both use it,
 * and render the dialogs with <ContactDialogs actions={...} lookups={...} />.
 */
export function useContactActions({ leadSources, consumerFields, partnerFields, onChanged }: Options) {
  const editor = useContactEditor({ leadSources, onSaved: onChanged, consumerFields, partnerFields });
  const router = useRouter();
  // A contact opens as its own page, like a quote or a sale.
  const openDetail = (contact: Contact) => router.push(`/dashboard/contacts/${contact.id}`);

  return { ...editor, openDetail };
}
