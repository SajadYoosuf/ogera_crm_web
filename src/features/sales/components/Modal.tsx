"use client";

/** Sales dialog: the shared Modal, opened whenever it is rendered. Closes on Escape and on a click outside; bottom sheet on phones. */

import type { ReactNode } from "react";
import { Modal as SharedModal } from "@/components/ui";

export default function Modal({ title, onClose, children, footer, busy, placement }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; busy?: boolean; /** "center" for a short question (cancel, void, discard); the default is a bottom sheet on phones. */ placement?: "sheet" | "center" }) {
  return <SharedModal open onClose={onClose} title={title} footer={footer} busy={busy} size="sm" placement={placement}>{children}</SharedModal>;
}
