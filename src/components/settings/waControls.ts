/**
 * Control styles for the WhatsApp Settings screens (WhatsAppTab, TemplatesTab, TemplateEditor).
 *
 * These are the shared kit's buttons and inputs, so the WhatsApp screens match every other page:
 * 44px tap targets on touch screens, 16px input text on phones (no iOS zoom) and a visible focus ring.
 */
import { buttonClass, CONTROL_BASE, controlState } from "@/components/ui";

export const waPrimary = buttonClass("primary", "md");

export const waAccent = buttonClass("primary", "md");

export const waSecondary = buttonClass("secondary", "md");

export const waInput = `${CONTROL_BASE} ${controlState(false)} h-10 px-3`;

export const waTextarea = `${CONTROL_BASE} ${controlState(false)} px-3 py-2`;
