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
import { Button, Input, Modal, SegmentedControl, StatusPill, Textarea, UiIcon } from "@/components/ui";
import ContactDetailModal from "@/features/contacts/components/ContactDetailModal";
import ContactFieldInput from "@/features/contacts/components/ContactFieldInput";
import type { useContactActions } from "@/features/contacts/hooks/useContactActions";
import type { useContactLookups } from "@/features/contacts/hooks/useContactLookups";
import { useAuth } from "@/context/AuthContext";
import type { ContactFieldDefinition } from "@/features/contacts/api/contacts";
import { KIND_LABELS, toCamel, type ContactForm, type ContactSource } from "@/features/contacts/utils";


/** A titled group of fields, so a long form reads as a few short steps. */
function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="border-b border-navy-100 pb-2 text-[13px] font-semibold text-navy-900">{title}</h3>
      {children}
    </section>
  );
}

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

      <Modal
        open={Boolean(editor)}
        onClose={closeEditor}
        size="lg"
        busy={isSaving}
        title={editor?.contact ? "Edit contact" : "Add contact"}
        description={editor?.contact ? `Editing ${KIND_LABELS[editor.values.contactType] ?? editor.values.contactType} contact` : "Save a new consumer, partner or dealer to your list"}
        footer={
          <>
            <Button disabled={isSaving} onClick={closeEditor}>Cancel</Button>
            <Button type="submit" form="contact-form" variant="primary" loading={isSaving} disabled={editor?.loading}>
              {isSaving ? "Saving…" : editor?.contact ? "Save changes" : "Add contact"}
            </Button>
          </>
        }
      >
        {editor && (
          <form id="contact-form" onSubmit={saveContact} noValidate className="flex flex-col gap-6">
            <FormSection title="Basics">
              {!editor.contact ? (
                <SegmentedControl
                  label="Contact type"
                  value={editor.values.contactType}
                  onValueChange={(value) => updateForm("contactType", value as ContactForm["contactType"])}
                  options={[{ value: "consumer", label: "Consumer" }, { value: "partner", label: "Partner" }, { value: "dealer", label: "Dealer" }]}
                  className="sm:w-full"
                />
              ) : (
                <StatusPill tone={editor.contact.kind === "partner" ? "brand" : editor.contact.kind === "dealer" ? "warning" : "info"} dot={false}>{KIND_LABELS[editor.values.contactType] ?? editor.values.contactType}</StatusPill>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Full name" data-autofocus autoComplete="off" value={editor.values.name} onChange={(e) => updateForm("name", e.target.value)} placeholder="e.g. Mujeeb Rahman" />
                <PhoneField key={editor.contact?.id ?? "new"} value={editor.values.phone} onChange={(value) => updateForm("phone", value)} />
              </div>
              {editor.values.contactType === "partner" && partnerFields.length > 0 && <div className="grid gap-4 sm:grid-cols-2">{partnerFields.map(renderProfileField)}</div>}
            </FormSection>

            <FormSection title="Location">
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField label="District" value={editor.values.district} onChange={(value) => updateForm("district", value)} placeholder="Select district" options={districtOptions} />
                {branches.length > 0 && (
                  <SelectField label="Branch" value={editor.values.branchId ? String(editor.values.branchId) : ""} onChange={(value) => updateForm("branchId", value ? Number(value) : null)} placeholder="Not assigned" options={[{ value: "", label: "Not assigned" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]} />
                )}
              </div>
              <Textarea label="Address" rows={2} value={editor.values.address} onChange={(e) => updateForm("address", e.target.value)} placeholder="House name, street, landmark" />
            </FormSection>

            {editor.values.contactType === "dealer" && (() => {
              const dealerTypeDef = dealerFields.find((field) => field.field_name === "dealer_type");
              const dealerTypeOptions = dealerTypeDef?.options ?? [];
              const dealerTypeValue = editor.values.dealerType;
              const repOptions = assigneeOptions.filter((opt) => opt.value !== "");
              return (
                <FormSection title="Dealer details">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input wrapperClassName="sm:col-span-2" label="Business name" autoComplete="off" value={editor.values.dealerBusinessName} onChange={(e) => updateForm("dealerBusinessName", e.target.value)} />
                    {dealerTypeDef ? (
                      <SelectField label="Dealer type" value={dealerTypeValue} onChange={(value) => updateForm("dealerType", value)} placeholder="Not recorded"
                        options={[
                          { value: "", label: "Not recorded" },
                          ...(dealerTypeValue && !dealerTypeOptions.includes(dealerTypeValue) ? [{ value: dealerTypeValue, label: dealerTypeValue }] : []),
                          ...dealerTypeOptions.map((o) => ({ value: o, label: o.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") })),
                        ]} />
                    ) : (
                      <Input label="Dealer type" autoComplete="off" value={dealerTypeValue} onChange={(e) => updateForm("dealerType", e.target.value)} />
                    )}
                    <Input label="GSTIN" autoComplete="off" value={editor.values.dealerGstin} onChange={(e) => updateForm("dealerGstin", e.target.value)} />
                    <Input label="Town / City" autoComplete="off" value={editor.values.dealerTownCity} onChange={(e) => updateForm("dealerTownCity", e.target.value)} />
                    <Input label="Pin code" inputMode="numeric" autoComplete="off" value={editor.values.dealerPinCode} onChange={(e) => updateForm("dealerPinCode", e.target.value)} />
                    {canAssign && repOptions.length > 0 && (
                      <div className="sm:col-span-2">
                        <SelectField label="Assigned rep" value={editor.values.dealerAssignedRep} onChange={(value) => updateForm("dealerAssignedRep", value)} placeholder="Not assigned" options={[{ value: "", label: "Not assigned" }, ...repOptions]} />
                      </div>
                    )}
                    {isAdmin && (
                      <>
                        <Input label="Credit limit" leading="₹" type="number" min="0" step="0.01" inputMode="decimal" autoComplete="off" value={editor.values.dealerCreditLimit} onChange={(e) => updateForm("dealerCreditLimit", e.target.value)} />
                        <Input label="Outstanding balance" leading="₹" type="number" min="0" step="0.01" inputMode="decimal" autoComplete="off" value={editor.values.dealerOutstandingBalance} onChange={(e) => updateForm("dealerOutstandingBalance", e.target.value)} />
                      </>
                    )}
                  </div>
                </FormSection>
              );
            })()}

            {editor.values.contactType === "consumer" && consumerFields.length > 0 && (
              <FormSection title="Project details"><div className="grid gap-4 sm:grid-cols-2">{consumerFields.map(renderProfileField)}</div></FormSection>
            )}

            <FormSection title="Source and ownership">
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField label="Source" value={sourceValue} onChange={(value) => updateForm("source", value as ContactSource)} placeholder="Not recorded" options={[{ value: "", label: "Not recorded" }, ...sourceOptions.map((name) => ({ value: name, label: name }))]} />
                {editor.contact && canAssign && assigneeOptions.length > 0 ? (
                  <SelectField label="Assigned to" value={editor.values.assignedTo} onChange={(value) => updateForm("assignedTo", value)} placeholder="Unassigned" options={assigneeOptions.filter((opt) => opt.value !== "")} />
                ) : editor.contact && editor.contact.assignedTo ? (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[13px] font-medium text-navy-700">Assigned to</span>
                    <div className="flex min-h-11 items-center gap-2.5 rounded-control border border-navy-200 bg-navy-50 px-3 sm:min-h-9">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-[10px] font-semibold text-white">{editor.contact.assignedTo.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}</span>
                      <span className="truncate text-sm text-navy-800">{editor.contact.assignedTo}</span>
                    </div>
                  </div>
                ) : null}
              </div>
              <SearchPicker label="Referred by" placeholder="Search by name or phone" selected={selectedReferral} search={searchReferral}
                onSelect={(item) => { setSelectedReferral(item); updateForm("referredByContactId", item ? item.id : null); }} />
            </FormSection>

            <FormSection title="Products">
              {editor.contact ? (
                <ContactProductsSection contactId={editor.contact.id} refreshKey={productsKey} onChanged={() => setProductsKey((key) => key + 1)} canEdit />
              ) : (
                <ContactStagedProducts items={stagedProducts} onAdd={addStagedProduct} onRemove={removeStagedProduct} />
              )}
            </FormSection>

            <FormSection title="Note and tags">
              <Textarea aria-label="Note" rows={3} value={editor.values.note} onChange={(e) => updateForm("note", e.target.value)} placeholder="Any important detail about this contact (optional)" />
              <Input label="Tags" value={editor.values.tags} onChange={(e) => updateForm("tags", e.target.value)} placeholder="e.g. vip, follow-up, bulk" hint="Optional. Separate tags with commas." />
            </FormSection>

            {formError && (
              <div role="alert" className="flex items-start gap-2.5 rounded-control border border-danger-200 bg-danger-50 px-3.5 py-3 text-sm text-danger-600">
                <UiIcon name="alert" className="mt-0.5 size-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        size="sm"
        busy={isSaving}
        title="Delete contact?"
        description={<>This permanently removes <strong className="font-medium text-navy-900">{deleteTarget?.name || deleteTarget?.phone}</strong> and cannot be undone.</>}
        footer={
          <>
            <Button disabled={isSaving} onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={isSaving} onClick={() => void deleteContact()}>{isSaving ? "Deleting…" : "Delete contact"}</Button>
          </>
        }
      >
        {formError && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-600">{formError}</p>}
      </Modal>
    </>
  );
}
