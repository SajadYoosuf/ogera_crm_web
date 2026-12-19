"use client";

import type { ContactSort } from "@/features/contacts/api/contacts";
import { SelectMenu } from "@/components/ui";

export const SORT_OPTIONS: { value: ContactSort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name_asc", label: "Name A–Z" },
  { value: "name_desc", label: "Name Z–A" },
];

/** "Sort by" dropdown. The choice is applied by the server, so paging stays correct. */
export default function ContactsSortMenu({ value, onChange }: { value: ContactSort; onChange: (value: ContactSort) => void }) {
  return (
    <SelectMenu
      aria-label="Sort contacts"
      value={value}
      onValueChange={(next) => onChange(next as ContactSort)}
      options={SORT_OPTIONS}
      wrapperClassName="min-w-0 flex-1 sm:w-40 sm:flex-none"
    />
  );
}
