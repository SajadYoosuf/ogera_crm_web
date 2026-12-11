"use client";

import { FilePlus2 } from "lucide-react";
import { Button, Modal } from "@/components/ui";

/**
 * Shown after a contact moves to the "quotation" stage (US-A1-02).
 * "Create quote" navigates to the new-quotation form for this contact.
 * "Later" dismisses — the stage move has already happened.
 */
export default function QuotationStagePrompt({ contactName, onCreate, onLater }: {
  contactName: string;
  onCreate: () => void;
  onLater: () => void;
}) {
  return (
    <Modal open onClose={onLater} size="sm" title={<>Create a quote for {contactName}?</>} description="They are now at the Quotation stage. Would you like to draft a quote now?"
      footer={<><Button onClick={onLater}>Later</Button><Button variant="primary" onClick={onCreate} leadingIcon={<FilePlus2 className="size-4" aria-hidden="true" />}>Create quote</Button></>}>
      <span className="sr-only">Choose Later to decide afterwards.</span>
    </Modal>
  );
}
