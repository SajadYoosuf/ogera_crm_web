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
import { createPortal } from "react-dom";
import { toast } from "@/components/ui";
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
  /** On the dark band of a record page. */
  onDark?: boolean;
};

export default function WhatsAppButton({ leadId, contactId, alreadySent, onSent, onDark = false }: Props) {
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
    toast.success("WhatsApp message sent.");
    onSent?.();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        title={everSent ? "Send another WhatsApp template" : "Start WhatsApp conversation"}
        className={onDark
          ? `tap inline-flex min-h-11 items-center gap-2 rounded-control border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 sm:min-h-9 ${
            everSent ? "border-white/15 bg-white/5 text-brand-300 hover:bg-white/15" : "border-white/20 bg-white/10 text-white hover:bg-white/20"
          }`
          : `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            everSent ? "border border-success-600/25 bg-success-50 text-success-600" : "bg-success-600 text-white hover:bg-brand-700"
          }`}
      >
        <svg className={onDark ? "size-4 shrink-0" : "h-3.5 w-3.5 shrink-0"} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        {onDark ? (everSent ? "WhatsApp sent ✓" : "Send WhatsApp") : everSent ? "WhatsApp ✓" : "WhatsApp"}
      </button>

      {/* In a portal: the record page's dark header would otherwise trap the dialog behind the page. */}
      {pickerOpen && createPortal(
        <TemplatePicker open onClose={() => setPickerOpen(false)} onSend={handleSend} />,
        document.body,
      )}
    </>
  );
}
