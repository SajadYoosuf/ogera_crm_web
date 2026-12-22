"use client";

/**
 * Confirms a delete. When the server refuses (something still uses the item) its reason shows here,
 * with a way to hide the item instead.
 */

import { useState } from "react";
import { Button, Modal } from "@/components/ui";

export default function DeleteDialog({ name, busy, onDelete, onHide, hideLabel = "Hide instead", onClose }: {
  name: string;
  busy: boolean;
  /** Resolves to null when deleted, or to the server's reason. */
  onDelete: () => Promise<string | null>;
  onHide?: () => void;
  hideLabel?: string;
  onClose: () => void;
}) {
  const [blocked, setBlocked] = useState<string | null>(null);

  return (
    <Modal open onClose={onClose} busy={busy} size="sm" placement="center" title={`Delete ${name}?`} description="This cannot be undone."
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          {blocked
            ? onHide && <Button variant="primary" disabled={busy} onClick={() => { onHide(); onClose(); }}>{hideLabel}</Button>
            : <Button variant="danger" disabled={busy} onClick={() => void onDelete().then((reason) => { if (reason) setBlocked(reason); else onClose(); })}>Delete</Button>}
        </>
      }>
      {blocked
        ? <p role="alert" className="text-sm text-danger-700">{blocked}</p>
        : <p className="text-sm text-navy-600">If something still uses it, you will be told and nothing is removed.</p>}
    </Modal>
  );
}
