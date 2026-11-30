"use client";

import { useEffect, useState } from "react";
import { listAllEmployees, type Employee } from "@/lib/api/employees";
import { useDistrictNames } from "@/features/contacts/hooks/useDistrictNames";
import { listLeadSources, listPartnerTypes, listContactFieldDefinitions, listBranches, type LeadSource, type PartnerTypeOption, type ContactFieldDefinition, type BranchOption } from "@/features/contacts/api/contacts";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";

/*
 * useContactLookups — loads all reference data the contacts screens need.
 *
 * WHAT IT LOADS:
 *   - consumerFields / partnerFields / dealerFields: field definitions from GET /contact-field-definitions
 *     These tell the form which fields to render, what type they are (dropdown/number/text),
 *     and what dropdown options are valid. This replaces the old hardcoded DEFAULT_HOUSE_STAGES
 *     and DEFAULT_TANK_TYPES approach.
 *   - leadSources: for the Source picker on the contact form
 *   - partnerTypes: for the partner type dropdown (from GET /contacts/partner-types)
 *   - districtNames: active districts from Settings → Districts
 *   - employees: for the Assigned To picker
 *
 * HOW FIELD DEFINITIONS WORK:
 *   Each ContactFieldDefinition has:
 *     field_name  → the key in the JSONB data dict (e.g. "tank_type")
 *     field_label → what to show in the UI (e.g. "Tank Type")
 *     field_type  → "dropdown" | "number" | "text" | "boolean"
 *     options     → for dropdowns: ["plastic", "steel", "fiber", ...]
 *     is_required → whether the form should mark it required
 *
 *   The form iterates over the returned definitions and renders the right input type for each.
 */

export function useContactLookups() {
  const { token, user } = useAuth();
  const [leadSources, setLeadSources] = useState<LeadSource[]>([]);
  const [partnerTypes, setPartnerTypes] = useState<PartnerTypeOption[]>([]);
  const [consumerFields, setConsumerFields] = useState<ContactFieldDefinition[]>([]);
  const [partnerFields, setPartnerFields] = useState<ContactFieldDefinition[]>([]);
  const [dealerFields, setDealerFields] = useState<ContactFieldDefinition[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeesFailed, setEmployeesFailed] = useState(false);
  // The staff list is for admin and manager only (GET /employees refuses other roles). Staff get no
  // assignee filters, assignee picker or assignee columns, and no request is made for them.
  const canAssign = isLeadHead(user) && !employeesFailed;

  useEffect(() => {
    if (!token) return;

    listLeadSources(token).then(setLeadSources).catch(() => {});
    listPartnerTypes(token).then(setPartnerTypes).catch(() => {});
    listContactFieldDefinitions(token, "consumer").then(setConsumerFields).catch(() => {});
    listContactFieldDefinitions(token, "partner").then(setPartnerFields).catch(() => {});
    listContactFieldDefinitions(token, "dealer").then(setDealerFields).catch(() => {});
    listBranches(token).then(setBranches).catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!canAssign || employees.length > 0 || !token) return;
    listAllEmployees(token)
      .then((result) => setEmployees(result.employees))
      .catch(() => setEmployeesFailed(true));
  }, [canAssign, employees.length, token]);

  const districtNames = useDistrictNames();

  return { leadSources, partnerTypes, consumerFields, partnerFields, dealerFields, branches, districtNames, employees, canAssign };
}
