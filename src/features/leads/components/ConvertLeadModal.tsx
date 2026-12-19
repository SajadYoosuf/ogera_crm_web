"use client";

/**
 * ConvertLeadModal — 2-step modal to convert a lead into a Contact.
 *
 * Step 1: choose contact type (Consumer / Partner), and fill only the fields the lead does not
 *         already have (name, phone, address required; district optional). No partner type is asked.
 * Step 2: summary → "Convert" button.
 * Success: redirect prompt.
 */

import { useRouter } from "next/navigation";
import type { useLeadConvert } from "@/features/leads/hooks/useLeadConvert";
import { useDistrictNames } from "@/features/contacts/hooks/useDistrictNames";
import { Button, Input, Modal, Select } from "@/components/ui";

type Props = { converter: ReturnType<typeof useLeadConvert> };

export default function ConvertLeadModal({ converter }: Props) {
  const {
    isOpen, step, lead, form, updateForm,
    isConverting, convertError, result,
    closeModal, nextStep, prevStep, confirm,
  } = converter;
  const districtNames = useDistrictNames();
  const router = useRouter();

  if (!isOpen) return null;

  const errorNote = convertError ? (
    <p role="alert" className="mt-4 rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-600">{convertError}</p>
  ) : null;

  // ── Success ──
  if (result) {
    return (
      <Modal
        open
        size="sm"
        onClose={closeModal}
        title="Lead converted"
        description={result.created ? "A new contact was created." : "Linked to an existing contact."}
        footer={
          <>
            <Button onClick={closeModal}>Stay here</Button>
            <Button variant="primary" onClick={() => { closeModal(); router.push("/dashboard/contacts"); }}>Go to Contacts</Button>
          </>
        }
      >
        <div className="flex items-center gap-3 rounded-control bg-success-50 px-3 py-3 text-sm text-success-600">
          <CheckIcon />
          <span>The lead is now marked as converted.</span>
        </div>
      </Modal>
    );
  }

  // ── Step 2: confirm ──
  if (step === 2) {
    return (
      <Modal
        open
        size="sm"
        onClose={closeModal}
        busy={isConverting}
        title="Confirm conversion"
        description="This will create a new contact and mark the lead as converted."
        footer={
          <>
            <Button disabled={isConverting} onClick={prevStep}>Back</Button>
            <Button variant="primary" loading={isConverting} onClick={confirm}>{isConverting ? "Converting…" : "Convert"}</Button>
          </>
        }
      >
        <dl className="space-y-2 rounded-control border border-navy-100 bg-navy-50/70 px-4 py-3 text-sm">
          <Row label="Name" value={form.name || "—"} />
          <Row label="Phone" value={form.phone || "—"} />
          <Row label="Type" value={form.contact_type === "partner" ? "Partner" : "Consumer"} />
          {form.address && <Row label="Address" value={form.address} />}
          {form.district && <Row label="District" value={form.district} />}
        </dl>
        {errorNote}
      </Modal>
    );
  }

  // ── Step 1: details ──
  return (
    <Modal
      open
      size="sm"
      onClose={closeModal}
      title="Convert to contact"
      description="Review and fill in the details before converting."
      footer={
        <>
          <Button onClick={closeModal}>Cancel</Button>
          <Button variant="primary" onClick={nextStep}>Next</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <p id="convert-type-label" className="mb-1.5 text-[13px] font-medium text-navy-700">Contact type</p>
          <div role="group" aria-labelledby="convert-type-label" className="grid grid-cols-2 gap-2">
            {(["consumer", "partner"] as const).map((ct) => (
              <button
                key={ct}
                type="button"
                aria-pressed={form.contact_type === ct}
                onClick={() => updateForm({ contact_type: ct })}
                className={`tap min-h-10 rounded-control border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 ${
                  form.contact_type === ct ? "border-brand-600 bg-brand-50 text-brand-800" : "border-navy-200 text-navy-700 hover:bg-navy-50"
                }`}
              >
                {ct === "consumer" ? "Consumer" : "Partner"}
              </button>
            ))}
          </div>
        </div>

        {!lead?.first_name && !lead?.last_name && (
          <Input label="Name" required placeholder="Full name" value={form.name} onChange={(e) => updateForm({ name: e.target.value })} />
        )}
        {!lead?.phone && (
          <Input label="Phone" required type="tel" inputMode="tel" autoComplete="tel" placeholder="Include the country code"
            value={form.phone} onChange={(e) => updateForm({ phone: e.target.value })} />
        )}
        {!lead?.address && (
          <Input label="Address" required placeholder="Street or locality" value={form.address} onChange={(e) => updateForm({ address: e.target.value })} />
        )}
        <Select label="District" hint="Optional" value={form.district} onChange={(e) => updateForm({ district: e.target.value })}>
          <option value="">Select a district</option>
          {districtNames.map((d) => <option key={d} value={d}>{d}</option>)}
        </Select>
      </div>
      {errorNote}
    </Modal>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-navy-500">{label}</dt>
      <dd className="text-right font-medium text-navy-800">{value}</dd>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <path d="m9 11 3 3L22 4" />
    </svg>
  );
}
