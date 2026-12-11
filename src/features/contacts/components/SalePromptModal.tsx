"use client";

import { ShoppingBag } from "lucide-react";
import { Button, Modal } from "@/components/ui";

/**
 * Shown after a contact moves to Won (FE-34). "Create sale" opens the new-sale form with the
 * contact and its products prefilled (FE-35). "Later" only closes it: the card keeps a
 * "Sale pending" badge until a sale is created (FE-36).
 */
export default function SalePromptModal({ contactName, onCreate, onLater }: {
  contactName: string;
  onCreate: () => void;
  onLater: () => void;
}) {
  return (
    <Modal open onClose={onLater} size="sm" title={<>Create sale for {contactName}?</>} description="They are now at Won. Their products are ready to bill."
      footer={<><Button onClick={onLater}>Later</Button><Button variant="primary" onClick={onCreate} leadingIcon={<ShoppingBag className="size-4" aria-hidden="true" />}>Create sale</Button></>}>
      <span className="sr-only">Choose Later to decide afterwards.</span>
    </Modal>
  );
}
