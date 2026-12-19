"use client";

import { Ellipsis } from "lucide-react";
import { Button, DropdownMenu, UiIcon, type MenuItem } from "@/components/ui";

/**
 * Less-used list actions in one "Manage" menu, so the page keeps a single obvious primary button.
 * Same pattern as ContactsMoreMenu. Any handler left out hides that item.
 */
export default function LeadsMoreMenu({ onImport, onExport, onBulkAssign }: { onImport?: () => void; onExport?: () => void; onBulkAssign?: () => void }) {
  const items: MenuItem[] = [
    ...(onImport ? [{ key: "import", label: "Import leads", onSelect: onImport }] : []),
    ...(onExport ? [{ key: "export", label: "Export leads", onSelect: onExport }] : []),
    ...(onBulkAssign ? [{ key: "assign", label: "Bulk assign", onSelect: onBulkAssign }] : []),
  ];
  return (
    <DropdownMenu
      label="More lead actions"
      items={items}
      trigger={<Button aria-label="More lead actions" compactOnPhone leadingIcon={<Ellipsis className="size-4 sm:hidden" aria-hidden="true" />} trailingIcon={<UiIcon name="chevron" className="size-3.5 max-sm:hidden" />}>Manage</Button>}
    />
  );
}
