"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";
import { Modal } from "./Modal";

/**
 * A centred "Are you sure?" for a delete, cancel or discard. One place, so every confirmation looks and behaves the
 * same: centred on every screen, the safe choice (Cancel) focused first, the action named after what it does
 * ("Delete lead", not "OK"), and a spinner on the button while it runs. The caller decides what happens on confirm;
 * close the dialog when it finishes, and show a toast for the result.
 *
 *   <ConfirmDialog open={open} title="Delete this lead?" description="Asha Menon will be removed from your lists."
 *     confirmLabel="Delete lead" busy={deleting} onConfirm={remove} onClose={() => setOpen(false)} />
 */
export function ConfirmDialog({
  open, title, description, confirmLabel = "Confirm", cancelLabel = "Cancel", tone = "destructive", busy = false, onConfirm, onClose, children,
}: {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** destructive (red) for delete and cancel; primary (green) for a safe confirmation. */
  tone?: "destructive" | "primary";
  /** True while the action runs: both buttons lock and the dialog cannot be dismissed. */
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
  /** Extra content under the description, such as a reason field. */
  children?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      placement="center"
      busy={busy}
      footer={
        <>
          <Button variant="secondary" data-autofocus disabled={busy} onClick={onClose}>{cancelLabel}</Button>
          <Button variant={tone === "destructive" ? "destructive" : "primary"} loading={busy} onClick={() => void onConfirm()}>{confirmLabel}</Button>
        </>
      }
    >
      {children ?? null}
    </Modal>
  );
}
