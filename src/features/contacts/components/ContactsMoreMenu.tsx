"use client";

import { Ellipsis } from "lucide-react";
import { Button, DropdownMenu, UiIcon, type MenuItem } from "@/components/ui";

/** Less-used list actions in one menu, so the page header keeps a single obvious primary button. */
export default function ContactsMoreMenu({ onImport, onExport, onBulkAssign }: { onImport?: () => void; onExport?: () => void; onBulkAssign?: () => void }) {
  const items: MenuItem[] = [
    ...(onImport ? [{ key: "import", label: "Import contacts", onSelect: onImport }] : []),
    ...(onExport ? [{ key: "export", label: "Export contacts", onSelect: onExport }] : []),
    ...(onBulkAssign ? [{ key: "assign", label: "Bulk assign", onSelect: onBulkAssign }] : []),
  ];
  return (
    <DropdownMenu
      label="More contact actions"
      items={items}
      trigger={<Button aria-label="More contact actions" compactOnPhone leadingIcon={<Ellipsis className="size-4 sm:hidden" aria-hidden="true" />} trailingIcon={<UiIcon name="chevron" className="size-3.5 max-sm:hidden" />}>Manage</Button>}
    />
  );
}
