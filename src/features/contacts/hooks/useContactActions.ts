"use client";

import { useState } from "react";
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
 * Edit, delete and detail-modal state for one contact. The Contacts list and the Pipeline board both use it,
 * and render the dialogs with <ContactDialogs actions={...} lookups={...} />.
 */
export function useContactActions({ leadSources, consumerFields, partnerFields, onChanged }: Options) {
  const editor = useContactEditor({ leadSources, onSaved: onChanged, consumerFields, partnerFields });
  const [detailContact, setDetailContact] = useState<Contact | null>(null);

  const openDetail = (contact: Contact) => setDetailContact(contact);

  // Any stage, activity or follow-up change happens inside the modal, so closing it reloads the screen.
  const closeDetail = () => {
    setDetailContact(null);
    void onChanged();
  };

  const editFromDetail = (contact: Contact) => {
    setDetailContact(null);
    editor.openEditor(contact);
  };

  const deleteFromDetail = (contact: Contact) => {
    setDetailContact(null);
    editor.setFormError("");
    editor.setDeleteTarget(contact);
  };

  return { ...editor, detailContact, openDetail, closeDetail, editFromDetail, deleteFromDetail };
}
