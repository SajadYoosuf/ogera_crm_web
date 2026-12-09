"use client";

/**
 * Dialogs shared by the Contacts list and the Pipeline board: the contact detail modal, the add / edit
 * form and the delete confirmation. State and handlers come from `useContactActions`, so both screens
 * edit and delete a contact the same way.
 */

import { useMemo, useState } from "react";
import ContactProductsSection from "@/features/contacts/components/ContactProductsSection";
import ContactStagedProducts from "@/features/contacts/components/ContactStagedProducts";
import PhoneField from "@/components/PhoneField";
import SearchPicker from "@/components/SearchPicker";
import SelectField from "@/components/SelectField";
import ContactDetailModal from "@/features/contacts/components/ContactDetailModal";
import ContactFieldInput from "@/features/contacts/components/ContactFieldInput";
import type { useContactActions } from "@/features/contacts/hooks/useContactActions";
import type { useContactLookups } from "@/features/contacts/hooks/useContactLookups";
import { useAuth } from "@/context/AuthContext";
import type { ContactFieldDefinition } from "@/features/contacts/api/contacts";
import { KIND_LABELS, toCamel, typeTone, type ContactForm, type ContactSource } from "@/features/contacts/utils";

const INPUT_CLS = "h-[42px] w-full rounded-[8px] border border-[#DEE1E5] bg-white px-3 text-[14px] text-[#1A1C21] placeholder:text-[#B4B8C2] outline-none transition-colors focus:border-[#0E7A4F] focus:ring-[3px] focus:ring-[rgba(14,122,79,0.12)]";

type ContactActions = ReturnType<typeof useContactActions>;
type ContactLookups = ReturnType<typeof useContactLookups>;

export default function ContactDialogs({ actions, lookups }: { actions: ContactActions; lookups: ContactLookups }) {
  const { leadSources, branches, consumerFields, partnerFields, dealerFields, districtNames, employees, canAssign } = lookups;
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const {
    editor, closeEditor, updateForm, saveContact, searchReferral, sourceValue,
    deleteTarget, setDeleteTarget, deleteContact, isSaving, formError, selectedReferral, setSelectedReferral,
    detailContact, closeDetail, editFromDetail, deleteFromDetail,
    stagedProducts, addStagedProduct, removeStagedProduct,
  } = actions;
  /** Bumped after an attach or detach on an existing contact, so its Products list reloads. */
  const [productsKey, setProductsKey] = useState(0);

  const assigneeOptions = useMemo(() => {
    const options = employees.filter((employee) => employee.is_active).map((employee) => ({ value: String(employee.id), label: `${employee.name} · ${(employee.role ?? "").replaceAll("_", " ")}` }));
    const currentId = editor?.contact?.assignedToId;
    if (currentId !== undefined && !options.some((option) => option.value === String(currentId))) options.unshift({ value: String(currentId), label: editor?.contact?.assignedTo ?? `Employee #${currentId}` });
    return options;
  }, [employees, editor?.contact]);

  // Older records may hold a district outside the list (e.g. "Calicut"); keep it selectable so it is not lost on edit.
  const currentDistrict = editor?.values.district ?? "";
  const districtOptions = useMemo(() => {
    const names = districtNames.includes(currentDistrict) || !currentDistrict.trim() ? districtNames : [currentDistrict, ...districtNames];
    return names.map((name) => ({ value: name, label: name }));
  }, [currentDistrict, districtNames]);
  const sourceOptions = useMemo(() => {
    // Offline (field visit) contacts come from the mobile app, which records the GPS location, so the web cannot create them.
    const names = leadSources.filter((item) => editor?.contact || item.slug !== "offline").map((item) => item.name);
    return sourceValue && !names.includes(sourceValue) ? [sourceValue, ...names] : names;
  }, [leadSources, sourceValue, editor?.contact]);

  // One shared renderer for every contact_field_definitions field: boolean → Yes / No, dropdown, number, text.
  const renderProfileField = (field: ContactFieldDefinition) => {
    const formKey = toCamel(field.field_name) as keyof ContactForm;
    const label = field.field_label ?? field.field_name;
    const currentValue = String((editor?.values as unknown as Record<string, unknown>)?.[formKey] ?? "");
    return (
      <ContactFieldInput
        key={field.id}
        label={label}
        kind={field.field_type}
        value={currentValue}
        options={field.options ?? []}
        onChange={(value) => updateForm(formKey, value as ContactForm[typeof formKey])}
      />
    );
  };

  return (
    <>
      <ContactDetailModal
        contact={detailContact}
        onClose={closeDetail}
        onEdit={editFromDetail}
        onDelete={deleteFromDetail}
      />

      {editor && (
        <div
          className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-[rgba(17,18,20,0.45)] backdrop-blur-[3px]"
          onClick={(e) => { if (e.target === e.currentTarget) closeEditor(); }}
        >
          <section
            className="w-full max-w-[560px] max-h-[90dvh] bg-white rounded-2xl shadow-[0_24px_64px_rgba(16,24,40,0.28)] flex flex-col overflow-hidden"
            role="dialog" aria-modal="true" aria-labelledby="contact-form-title"
          >
            {/* Header */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#EFEFF2] px-6 py-5">
              <div>
                <h2 id="contact-form-title" className="text-[19px] font-bold tracking-[-0.01em] text-[#1A1C21]">
                  {editor.contact ? "Edit contact" : "Add Contact"}
                </h2>
                <p className="mt-0.5 text-[13px] text-[#6B7080]">
                  {editor.contact
                    ? `Editing ${KIND_LABELS[editor.values.contactType] ?? editor.values.contactType} contact`
                    : "Save a new lead or partner to your list"}
                </p>
              </div>
              <button
                type="button" onClick={closeEditor} aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-[#6B7080] transition-colors hover:bg-[#F0F0F3]"
              >
                <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={saveContact} noValidate className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-4">

                {/* Type tabs — new contacts only; badge for edit */}
                {!editor.contact ? (
                  <div role="tablist" aria-label="Contact type" className="flex gap-0.5 rounded-[9px] bg-[#F3F3F5] p-[3px]">
                    {(["consumer", "partner", "dealer"] as const).map((type) => {
                      const active = editor.values.contactType === type;
                      const labels = { consumer: "Consumer", partner: "Partner", dealer: "Dealer" } as const;
                      return (
                        <button
                          key={type} type="button" role="tab" aria-selected={active}
                          onClick={() => updateForm("contactType", type)}
                          className={`flex-1 h-[34px] whitespace-nowrap rounded-[7px] text-sm transition-colors ${active ? "bg-white font-semibold text-[#1A1C21] shadow-sm" : "font-medium text-[#5F6473] hover:text-[#1A1C21]"}`}
                        >
                          {labels[type]}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center rounded-[6px] px-2.5 py-1 text-xs font-semibold ${typeTone(editor.contact)}`}>
                      {KIND_LABELS[editor.values.contactType] ?? editor.values.contactType}
                    </span>
                  </div>
                )}

                {/* Name */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ac-name" className="text-[13px] font-semibold text-[#3A3F46]">
                    Full name
                  </label>
                  <input
                    id="ac-name" type="text" autoComplete="off"
                    value={editor.values.name}
                    onChange={(e) => updateForm("name", e.target.value)}
                    placeholder="e.g. Mujeeb Rahman"
                    className="h-[42px] w-full rounded-[8px] border border-[#DEE1E5] bg-white px-3 text-[14px] text-[#1A1C21] placeholder:text-[#B4B8C2] outline-none transition-colors focus:border-[#0E7A4F] focus:ring-[3px] focus:ring-[rgba(14,122,79,0.12)]"
                  />
                </div>

                {/* Phone */}
                <PhoneField key={editor.contact?.id ?? "new"} value={editor.values.phone} onChange={(value) => updateForm("phone", value)} />

                {/* Partner-specific: rendered dynamically from contact_field_definitions */}
                {editor.values.contactType === "partner" && partnerFields.length > 0 && (
                  <>{partnerFields.map(renderProfileField)}</>
                )}


                {/* Source + District */}
                <div className="grid grid-cols-2 gap-3">
                  <SelectField
                    label="Source"
                    value={sourceValue}
                    onChange={(value) => updateForm("source", value as ContactSource)}
                    placeholder="Not recorded"
                    options={[{ value: "", label: "Not recorded" }, ...sourceOptions.map((name) => ({ value: name, label: name }))]}
                  />
                  <SelectField
                    label="District"
                    value={editor.values.district}
                    onChange={(value) => updateForm("district", value)}
                    placeholder="Select district"
                    options={districtOptions}
                  />
                </div>

                {/* Branch */}
                {branches.length > 0 && (
                  <SelectField
                    label="Branch"
                    value={editor.values.branchId ? String(editor.values.branchId) : ""}
                    onChange={(value) => updateForm("branchId", value ? Number(value) : null)}
                    placeholder="Not assigned"
                    options={[{ value: "", label: "Not assigned" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]}
                  />
                )}

                {/* Address */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ac-address" className="text-[13px] font-semibold text-[#3A3F46]">Address</label>
                  <textarea
                    id="ac-address" rows={2}
                    value={editor.values.address}
                    onChange={(e) => updateForm("address", e.target.value)}
                    placeholder="House name, street, landmark"
                    className="w-full resize-none rounded-[8px] border border-[#DEE1E5] bg-white px-3 py-2.5 text-[14px] text-[#1A1C21] placeholder:text-[#B4B8C2] outline-none transition-colors focus:border-[#0E7A4F] focus:ring-[3px] focus:ring-[rgba(14,122,79,0.12)]"
                  />
                </div>

                {/* Dealer-specific fields. Money inputs show for admins only; the rep picker needs the employee list. */}
                {editor.values.contactType === "dealer" && (() => {
                  const dealerTypeDef = dealerFields.find((field) => field.field_name === "dealer_type");
                  const dealerTypeOptions = dealerTypeDef?.options ?? [];
                  const dealerTypeValue = editor.values.dealerType;
                  const repOptions = assigneeOptions.filter((opt) => opt.value !== "");
                  return (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="col-span-2 flex flex-col gap-1.5">
                        <label htmlFor="ac-dealer-business" className="text-[13px] font-semibold text-[#3A3F46]">Business name</label>
                        <input id="ac-dealer-business" type="text" autoComplete="off" value={editor.values.dealerBusinessName}
                          onChange={(e) => updateForm("dealerBusinessName", e.target.value)} className={INPUT_CLS} />
                      </div>
                      {dealerTypeDef ? (
                        <SelectField
                          label="Dealer type"
                          value={dealerTypeValue}
                          onChange={(value) => updateForm("dealerType", value)}
                          placeholder="Not recorded"
                          options={[
                            { value: "", label: "Not recorded" },
                            ...(dealerTypeValue && !dealerTypeOptions.includes(dealerTypeValue) ? [{ value: dealerTypeValue, label: dealerTypeValue }] : []),
                            ...dealerTypeOptions.map((o) => ({ value: o, label: o.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") })),
                          ]}
                        />
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="ac-dealer-type" className="text-[13px] font-semibold text-[#3A3F46]">Dealer type</label>
                          <input id="ac-dealer-type" type="text" autoComplete="off" value={dealerTypeValue}
                            onChange={(e) => updateForm("dealerType", e.target.value)} className={INPUT_CLS} />
                        </div>
                      )}
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="ac-dealer-gstin" className="text-[13px] font-semibold text-[#3A3F46]">GSTIN</label>
                        <input id="ac-dealer-gstin" type="text" autoComplete="off" value={editor.values.dealerGstin}
                          onChange={(e) => updateForm("dealerGstin", e.target.value)} className={INPUT_CLS} />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="ac-dealer-town" className="text-[13px] font-semibold text-[#3A3F46]">Town / City</label>
                        <input id="ac-dealer-town" type="text" autoComplete="off" value={editor.values.dealerTownCity}
                          onChange={(e) => updateForm("dealerTownCity", e.target.value)} className={INPUT_CLS} />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="ac-dealer-pin" className="text-[13px] font-semibold text-[#3A3F46]">Pin code</label>
                        <input id="ac-dealer-pin" type="text" inputMode="numeric" autoComplete="off" value={editor.values.dealerPinCode}
                          onChange={(e) => updateForm("dealerPinCode", e.target.value)} className={INPUT_CLS} />
                      </div>
                      {canAssign && repOptions.length > 0 && (
                        <div className="col-span-2">
                          <SelectField
                            label="Assigned rep"
                            value={editor.values.dealerAssignedRep}
                            onChange={(value) => updateForm("dealerAssignedRep", value)}
                            placeholder="Not assigned"
                            options={[{ value: "", label: "Not assigned" }, ...repOptions]}
                          />
                        </div>
                      )}
                      {isAdmin && (
                        <>
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="ac-dealer-credit" className="text-[13px] font-semibold text-[#3A3F46]">Credit limit (₹)</label>
                            <input id="ac-dealer-credit" type="number" min="0" step="0.01" inputMode="decimal" autoComplete="off" value={editor.values.dealerCreditLimit}
                              onChange={(e) => updateForm("dealerCreditLimit", e.target.value)} className={INPUT_CLS} />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="ac-dealer-outstanding" className="text-[13px] font-semibold text-[#3A3F46]">Outstanding balance (₹)</label>
                            <input id="ac-dealer-outstanding" type="number" min="0" step="0.01" inputMode="decimal" autoComplete="off" value={editor.values.dealerOutstandingBalance}
                              onChange={(e) => updateForm("dealerOutstandingBalance", e.target.value)} className={INPUT_CLS} />
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}

                {/* Consumer-specific fields: rendered dynamically from contact_field_definitions */}
                {editor.values.contactType === "consumer" && consumerFields.length > 0 && (
                  <div className="grid grid-cols-2 gap-3">
                    {consumerFields.map(renderProfileField)}
                  </div>
                )}

                {/* Assigned to — shown on Edit only; new contacts start unassigned and the manager assigns them */}
                {editor.contact && canAssign && assigneeOptions.length > 0 ? (
                  <SelectField
                    label="Assigned to"
                    value={editor.values.assignedTo}
                    onChange={(value) => updateForm("assignedTo", value)}
                    placeholder="Unassigned"
                    options={assigneeOptions.filter((opt) => opt.value !== "")}
                  />
                ) : editor.contact && editor.contact.assignedTo ? (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-gray-700">Assigned to</span>
                    <div className="flex h-11 items-center gap-2.5 rounded-lg border border-gray-200 bg-[#FAFAFA] px-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0E4D3A] text-[11px] font-bold text-white">
                        {editor.contact.assignedTo.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}
                      </span>
                      <span className="truncate text-sm font-medium text-gray-900">{editor.contact.assignedTo}</span>
                    </div>
                  </div>
                ) : null}

                {/* Referred by */}
                <SearchPicker
                  label="Referred by"
                  placeholder="Search by name or phone"
                  selected={selectedReferral}
                  search={searchReferral}
                  onSelect={(item) => {
                    setSelectedReferral(item);
                    updateForm("referredByContactId", item ? item.id : null);
                  }}
                />


                {/* Products — on Edit they save straight away; on Add they are attached when the contact is saved */}
                {editor.contact ? (
                  <ContactProductsSection
                    contactId={editor.contact.id}
                    refreshKey={productsKey}
                    onChanged={() => setProductsKey((key) => key + 1)}
                    canEdit
                  />
                ) : (
                  <ContactStagedProducts items={stagedProducts} onAdd={addStagedProduct} onRemove={removeStagedProduct} />
                )}

                {/* Note — optional, all contact types */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ac-note" className="text-[13px] font-semibold text-[#3A3F46]">
                    Note <span className="font-normal text-[#9BA3B2]">(optional)</span>
                  </label>
                  <textarea
                    id="ac-note" rows={3}
                    value={editor.values.note}
                    onChange={(e) => updateForm("note", e.target.value)}
                    placeholder="Any important detail about this contact…"
                    className="w-full resize-none rounded-[8px] border border-[#DEE1E5] bg-white px-3 py-2.5 text-[14px] text-[#1A1C21] placeholder:text-[#B4B8C2] outline-none transition-colors focus:border-[#0E7A4F] focus:ring-[3px] focus:ring-[rgba(14,122,79,0.12)]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ac-tags" className="text-[13px] font-semibold text-[#3A3F46]">
                    Tags <span className="font-normal text-[#9BA3B2]">(comma-separated, optional)</span>
                  </label>
                  <input
                    id="ac-tags"
                    value={editor.values.tags}
                    onChange={(e) => updateForm("tags", e.target.value)}
                    placeholder="e.g. vip, follow-up, bulk"
                    className="h-10 w-full rounded-[8px] border border-[#DEE1E5] bg-white px-3 text-[14px] text-[#1A1C21] placeholder:text-[#B4B8C2] outline-none transition-colors focus:border-[#0E7A4F] focus:ring-[3px] focus:ring-[rgba(14,122,79,0.12)]"
                  />
                </div>

                {formError && (
                  <div role="alert" className="flex items-start gap-3 rounded-[10px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    <svg className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
                    </svg>
                    <span>{formError}</span>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#EFEFF2] px-6 py-4">
                <button
                  type="button" disabled={isSaving} onClick={closeEditor}
                  className="h-10 rounded-[8px] border border-[#DEE1E5] bg-white px-4 text-[14px] font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit" disabled={isSaving || editor.loading}
                  className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-[#0E4D3A] px-5 text-[14px] font-bold text-white transition-colors hover:bg-[#0B3E2F] disabled:opacity-60"
                >
                  {isSaving && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />}
                  {isSaving ? "Saving…" : editor.contact ? "Save changes" : "Add Contact"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-[rgba(17,18,20,0.45)] backdrop-blur-[5px]">
          <section className="w-full max-w-md bg-white rounded-2xl shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <div className="px-6 pt-6">
              <h2 id="delete-title" className="text-lg font-bold text-[#0a192f]">Delete contact?</h2>
              <p className="mt-2 text-sm text-gray-500 leading-relaxed">This permanently removes <strong className="text-gray-900">{deleteTarget.name || deleteTarget.phone}</strong> and cannot be undone.</p>
              {formError && <p role="alert" className="mt-4 px-3 py-2.5 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-700">{formError}</p>}
            </div>
            <footer className="flex justify-end gap-2.5 px-6 py-4 mt-6 border-t border-gray-100 bg-white rounded-b-2xl">
              <button type="button" disabled={isSaving} onClick={() => setDeleteTarget(null)} className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors">Cancel</button>
              <button type="button" disabled={isSaving} onClick={() => void deleteContact()} className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-60 transition-colors">{isSaving ? "Deleting…" : "Delete contact"}</button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
