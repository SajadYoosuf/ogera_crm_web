import type { ApiContact, ApiContactType, PartnerTypeOption } from "@/features/contacts/api/contacts";

/** createdFrom / createdTo are `YYYY-MM-DD` IST dates ("" = open ended). They travel as one range. */
export type Filters = { type: string; partnerType: string; source: string; district: string; assignedTo: string; createdBy: string; createdFrom: string; createdTo: string };
export const NO_FILTERS: Filters = { type: "", partnerType: "", source: "", district: "", assignedTo: "", createdBy: "", createdFrom: "", createdTo: "" };
export const PAGE_SIZE = 10;
export const KIND_LABELS: Record<string, string> = { consumer: "Consumer", partner: "Partner", dealer: "Dealer" };
export const TYPE_TABS = [{ value: "", label: "All Contacts" }, { value: "consumer", label: "Consumer" }, { value: "partner", label: "Partner" }, { value: "dealer", label: "Dealer" }];
export const professionLabel = (value: string) => value.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
// Fallback until GET /contacts/partner-types answers; the backend reads these from contact_field_definitions.
export const DEFAULT_PARTNER_TYPES: PartnerTypeOption[] = ["plumber", "engineer", "interior_designer", "architect", "contractor", "electrician"]
  .map((value) => ({ value, label: professionLabel(value) }));
// House stages come from Settings > Lists & Options; this list shows until they load (the backend's defaults).
export const DEFAULT_HOUSE_STAGES = [
  { value: "ready", label: "Ready" },
  { value: "under_construction", label: "Under construction" },
  { value: "renovation", label: "Renovation" },
];
// Tank types from Settings > Lists & Options; these are the backend's seed defaults.
export const DEFAULT_TANK_TYPES = [
  { value: "plastic", label: "Plastic" },
  { value: "concrete", label: "Concrete" },
  { value: "steel", label: "Steel" },
  { value: "other", label: "Other" },
];
export const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase() as string);

export type ContactSource = string;

export interface Contact {
  id: number; kind: ApiContactType; partnerType?: string; name: string; phone: string; stage?: string; source?: string;
  branch?: string; address?: string; district?: string; assignedTo?: string; assignedToId?: number;
  /** Name of the employee who created the contact. */
  createdBy?: string; createdByBranch?: string; createdAt: string;
  /** Lead this contact was converted from; null for contacts created directly. */
  leadId?: number | null;
  tags?: string[];
}
export interface ContactForm {
  name: string; phone: string; contactType: ApiContactType; source: ContactSource;
  branchId: number | null;
  address: string; district: string; houseStage: string; tankType: string; tankCapacity: string; tankAge: string;
  partnerType: string; workArea: string; referredByContactId: number | null; assignedTo: string;
  /** Dealer fields (only used when contactType is 'dealer'). Strings, as typed; converted on save. */
  dealerBusinessName: string; dealerGstin: string; dealerType: string; dealerTownCity: string; dealerPinCode: string;
  dealerAssignedRep: string; dealerCreditLimit: string; dealerOutstandingBalance: string;
  /** Optional free-text note about this contact. */
  note: string;
  /** Comma-separated as typed; split on save. */
  tags: string;
}

export const blankContact: ContactForm = {
  name: "", phone: "", contactType: "consumer", source: "",
  branchId: null,
  address: "", district: "", houseStage: "", tankType: "", tankCapacity: "", tankAge: "",
  partnerType: "", workArea: "", referredByContactId: null, assignedTo: "",
  dealerBusinessName: "", dealerGstin: "", dealerType: "", dealerTownCity: "", dealerPinCode: "",
  dealerAssignedRep: "", dealerCreditLimit: "", dealerOutstandingBalance: "",
  note: "",
  tags: "",
};
export const fromApi = (contact: ApiContact): Contact => ({
  id: contact.id, name: contact.name, phone: contact.phone, kind: contact.contact_type, partnerType: contact.partner_type || undefined,
  branch: contact.branch?.name ?? undefined, source: contact.lead_source?.name, address: contact.address || undefined, district: contact.district,
  stage: contact.lead_stage?.stage_slug,
  assignedTo: contact.assigned_to?.name ?? undefined,
  assignedToId: contact.assigned_to?.id ?? undefined,
  createdBy: contact.created_by?.name ?? undefined,
  createdByBranch: contact.created_by_branch ?? undefined,
  createdAt: contact.created_at,
  leadId: contact.lead_id ?? null,
  tags: contact.tags ?? [],
});
export const displayLocation = (contact: Contact) => contact.address || contact.district || "Location not added";
/** Badge colours for a contact's type, shared by the Contacts table and the contact dialogs. */
export const typeTone = (contact: Contact) =>
  contact.kind === "partner" ? "bg-[#E7F5EE] text-[#0E4D3A]" :
  "bg-[#EEF4FF] text-[#1D5BBF]";
export const toForm = (contact: Contact): ContactForm => ({
  name: contact.name, phone: contact.phone, contactType: contact.kind, source: contact.source ?? "",
  branchId: null,  // filled from detail load in useContactEditor (list rows don't carry branch_id)
  address: contact.address ?? "", district: contact.district ?? "", houseStage: "", tankType: "", tankCapacity: "", tankAge: "",
  partnerType: contact.partnerType ?? "", workArea: "",
  referredByContactId: null,
  assignedTo: contact.assignedToId === undefined ? "" : String(contact.assignedToId),
  dealerBusinessName: "", dealerGstin: "", dealerType: "", dealerTownCity: "", dealerPinCode: "",
  dealerAssignedRep: "", dealerCreditLimit: "", dealerOutstandingBalance: "",  // filled from detail load in useContactEditor
  note: "",  // filled from detail load in useContactEditor
  tags: (contact.tags ?? []).join(", "),
});

