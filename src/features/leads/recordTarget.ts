/** The record an activity or follow-up popup writes to: a lead or a contact, never both. */
export type RecordTarget =
  | { leadId: number; leadName: string; contactId?: undefined; contactName?: undefined }
  | { contactId: number; contactName: string; leadId?: undefined; leadName?: undefined };
