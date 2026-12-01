/**
 * Control styles for the WhatsApp Settings screens (WhatsAppTab, TemplatesTab, TemplateEditor).
 *
 * Kept apart from ui.tsx, which the other settings tabs share. Here: 44px tap targets on phones,
 * 16px input text on phones (so iOS does not zoom), visible keyboard focus, and secondary text
 * that passes contrast on white.
 */

const focusRing = "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]";

export const waPrimary = `inline-flex h-11 md:h-10 items-center justify-center gap-2 rounded-[8px] bg-[#0E4D3A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0B3E2F] disabled:opacity-60 ${focusRing}`;

export const waAccent = `inline-flex h-11 md:h-10 items-center justify-center gap-2 rounded-[8px] bg-[#0E4D3A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0B3E2F] disabled:cursor-not-allowed disabled:bg-[#DDE2DE] disabled:text-[#6B7080] ${focusRing}`;

export const waSecondary = `inline-flex h-11 md:h-10 items-center justify-center gap-2 rounded-[8px] border border-[#D5D7DE] bg-white px-4 text-sm font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] disabled:opacity-50 ${focusRing}`;

export const waInput = `h-11 md:h-10 w-full rounded-[8px] border border-[#D5D7DE] bg-white px-3 text-base md:text-sm disabled:bg-[#F6F6F8] disabled:text-[#6B7080] ${focusRing}`;

export const waTextarea = `w-full rounded-[8px] border border-[#D5D7DE] bg-white px-3 py-2 text-base md:text-sm disabled:bg-[#F6F6F8] disabled:text-[#6B7080] ${focusRing}`;
