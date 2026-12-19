/**
 * Contact activity and follow-up calls.
 *
 * Contacts have their own routes. A task's status is changed at PATCH /contact-interactions/{id};
 * the lead route PATCH /interactions/{id} does not serve contact tasks. Reschedule, reassign and
 * delete stay under /contacts/{id}/interactions/{iid}.
 *
 * Listing, logging and scheduling are in lib/api/interactions and re-exported here so the contact
 * UI can import every contact call from one place.
 *
 * Always pass the JWT token from useAuth().token. Every function throws ApiError on failure.
 */

import { apiCall } from "@/lib/api/auth";
import type { Interaction, UpdateTaskInput } from "@/lib/api/interactions";

export { listContactInteractions, logContactActivity, scheduleContactTask } from "@/lib/api/interactions";

/** PATCH /contact-interactions/{id} — start, or complete with an outcome. Assignee or admin/manager. */
export const updateContactTask = (token: string, interactionId: number, input: UpdateTaskInput): Promise<Interaction> =>
  apiCall<Interaction>(token, "PATCH", `/contact-interactions/${interactionId}`, input);

/** PATCH /contacts/{id}/interactions/{iid}/reschedule — move a task's due time. Assignee, or admin/manager. */
export const rescheduleContactTask = (token: string, contactId: number, interactionId: number, dueAt: string, reason?: string): Promise<Interaction> =>
  apiCall<Interaction>(token, "PATCH", `/contacts/${contactId}/interactions/${interactionId}/reschedule`, {
    due_at: dueAt,
    ...(reason && reason.trim() ? { reason: reason.trim() } : {}),
  });

/** PATCH /contacts/{id}/interactions/{iid}/reassign — admin/manager only. */
export const reassignContactTask = (token: string, contactId: number, interactionId: number, assignedTo: number): Promise<Interaction> =>
  apiCall<Interaction>(token, "PATCH", `/contacts/${contactId}/interactions/${interactionId}/reassign`, { assigned_to: assignedTo });

/** DELETE /contacts/{id}/interactions/{iid} — admin/manager only. */
export const deleteContactInteraction = (token: string, contactId: number, interactionId: number): Promise<void> =>
  apiCall<void>(token, "DELETE", `/contacts/${contactId}/interactions/${interactionId}`);
