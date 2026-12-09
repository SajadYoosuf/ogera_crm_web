"use client";

/** Sales dialog: the shared Modal, opened whenever it is rendered. Closes on Escape and on a click outside; bottom sheet on phones. */

import type { ReactNode } from "react";
import { Modal as SharedModal } from "@/components/ui";

export default function Modal({ title, onClose, children, footer, busy }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; busy?: boolean }) {
  return <SharedModal open onClose={onClose} title={title} footer={footer} busy={busy} size="sm">{children}</SharedModal>;
}
