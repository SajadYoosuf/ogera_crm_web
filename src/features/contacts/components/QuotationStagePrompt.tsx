"use client";

import { useDialog } from "@/features/leads/hooks/useDialog";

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
  const dialogRef = useDialog<HTMLDivElement>(onLater);

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-[rgba(17,18,20,0.45)] p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onLater(); }}
    >
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="quote-prompt-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-[0_24px_64px_rgba(16,24,40,0.28)] outline-none">
        <h3 id="quote-prompt-title" className="text-base font-bold text-[#1A1C21]">
          Create a quote for {contactName}?
        </h3>
        <p className="mt-1 text-sm text-[#6B7080]">
          They are now at the Quotation stage. Would you like to draft a quote now?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onLater}
            className="h-10 rounded-lg border border-[#DEE1E5] bg-white px-4 text-sm font-semibold text-[#3A3E4A] hover:bg-[#F4FBF7]">
            Later
          </button>
          <button type="button" onClick={onCreate}
            className="h-10 rounded-lg bg-[#0E4D3A] px-4 text-sm font-semibold text-white hover:bg-[#0A3A2B]">
            Create quote
          </button>
        </div>
      </div>
    </div>
  );
}
