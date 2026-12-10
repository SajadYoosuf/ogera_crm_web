"use client";

/**
 * WhatsAppButton — opens TemplatePicker so the user can choose and send any
 * approved template to start (or continue) a WhatsApp conversation.
 *
 * Pass `leadId` for leads and contacts that were converted from a lead.
 * Pass `contactId` (without `leadId`) for direct contacts — routes to
 * POST /contacts/{id}/whatsapp-reply instead.
 *
 * Re-openable: once a template is sent the button returns to its normal state
 * so staff can send another template at any time.
 */

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { sendWhatsAppReply } from "@/features/leads/api/leadSettings";
import { sendContactWhatsAppReply } from "@/features/contacts/api/contacts";
import TemplatePicker from "@/features/whatsapp-inbox/TemplatePicker";
import type { WhatsAppTemplate } from "@/features/whatsapp/api/templates";

type Props = {
  /** Lead id — use for leads and contacts converted from a lead. */
  leadId?: number;
  /** Contact id — use only when the contact has no lead (direct contact). */
  contactId?: number;
  alreadySent: boolean;
  onSent?: () => void;
};

export default function WhatsAppButton({ leadId, contactId, alreadySent, onSent }: Props) {
  const { token } = useAuth();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [everSent, setEverSent] = useState(alreadySent);

  async function handleSend(template: WhatsAppTemplate, values: string[]) {
    if (!token) throw new Error("Not authenticated.");
    if (leadId) {
      await sendWhatsAppReply(token, leadId, {
        template_name: template.name,
        template_params: values,
      });
    } else if (contactId) {
      await sendContactWhatsAppReply(token, contactId, {
        template_name: template.name,
        template_params: values,
      });
    } else {
      throw new Error("No lead or contact ID provided.");
    }
    setEverSent(true);
    onSent?.();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        title={everSent ? "Send another WhatsApp template" : "Start WhatsApp conversation"}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
          everSent
            ? "border border-green-300 bg-green-50 text-green-700 hover:bg-green-100"
            : "bg-green-600 text-white hover:bg-green-700"
        }`}
      >
        <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        {everSent ? "WhatsApp ✓" : "WhatsApp"}
      </button>

      <TemplatePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSend={handleSend}
      />
    </>
  );
}
