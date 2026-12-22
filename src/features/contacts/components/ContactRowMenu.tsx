"use client";

import RowActionMenu from "@/components/RowActionMenu";

/**
 * The ⋮ actions for one contact, in the table and on the cards. Same menu as the leads list:
 * Edit, Activity Log, Follow-up, Delete. Contacts have no Convert.
 */
export default function ContactRowMenu({ label, name, onEdit, onActivityLog, onFollowup, onDelete }: {
  label: string;
  /** The contact's name, so the delete question can say who is removed. */
  name: string;
  onEdit: () => void;
  onActivityLog: () => void;
  /** Omit when the user may not create follow-ups. */
  onFollowup?: () => void;
  /** Omit when the user may not delete contacts. */
  onDelete?: () => Promise<void>;
}) {
  return (
    <RowActionMenu
      label={`More actions for ${label}`}
      deleteQuestion="Delete this contact?"
      deleteDescription={`${name} will be removed from your contacts.`}
      deleteConfirmLabel="Delete contact"
      onEdit={onEdit}
      onActivityLog={onActivityLog}
      onFollowup={onFollowup}
      onDelete={onDelete}
    />
  );
}
