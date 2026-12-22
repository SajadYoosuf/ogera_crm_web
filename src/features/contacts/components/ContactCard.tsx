"use client";

/**
 * ContactCard — one contact as a row on phones and tablets (below the lg breakpoint, where the table takes over).
 *
 * Laid out like the lead card so both lists feel the same: avatar | name and phone | a big green Call button |
 * the ⋮ menu, then the details under the name. The name is a real button, so the contact opens from the keyboard too.
 */

import { Phone } from "lucide-react";
import type { ReactNode } from "react";
import type { Contact } from "@/features/contacts/utils";

const DATE_FORMAT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export type ContactCardProps = {
  contact: Contact;
  /** Heads see who owns the contact. */
  canAssign: boolean;
  onOpen: () => void;
  /** The ⋮ menu (ContactRowMenu), passed in so the card stays presentational. */
  actionMenu: ReactNode;
  /** Consumer / Partner / Dealer pill and the pipeline stage pill, built by the list so colours stay in one place. */
  kindPill: ReactNode;
  stagePill: ReactNode;
};

export default function ContactCard({ contact, canAssign, onOpen, actionMenu, kindPill, stagePill }: ContactCardProps) {
  const name = contact.name || "Unnamed contact";
  const callHref = contact.phone ? `tel:${contact.phone.replace(/[^\d+]/g, "")}` : null;
  const place = contact.address || contact.district;

  return (
    <li className="px-4 py-3.5 sm:rounded-card sm:border sm:border-navy-200/70 sm:bg-white sm:shadow-card">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1">
        <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-brand-50 text-[15px] font-semibold text-brand-700 ring-1 ring-brand-100">
          {initialOf(contact)}
        </span>
        <button
          type="button"
          onClick={onOpen}
          className="min-h-11 min-w-0 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
        >
          <span className={`block truncate text-base font-semibold leading-snug tracking-[-0.01em] ${contact.name ? "text-navy-900" : "italic text-navy-500"}`}>{name}</span>
          <span className="block truncate text-sm tabular-nums leading-snug text-navy-600">{contact.phone || "No phone number"}</span>
        </button>
        {callHref ? (
          <a
            href={callHref}
            aria-label={`Call ${name}`}
            onClick={(e) => e.stopPropagation()}
            className="flex size-11 items-center justify-center rounded-full bg-brand-600 text-white shadow-brand transition-[background-color,transform] hover:bg-brand-700 active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
          >
            <Phone aria-hidden="true" className="size-5" />
          </a>
        ) : <span />}
        <div className="-mr-2" onClick={(e) => e.stopPropagation()}>{actionMenu}</div>

        {/* Details sit under the name, in the same column. */}
        <div className="col-span-3 col-start-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] leading-5">
          {contact.branch && <span className="font-medium capitalize text-navy-700">{contact.branch}</span>}
          {place ? <span className="min-w-0 truncate text-navy-600">{contact.branch ? "· " : ""}{place}</span> : <span className="text-navy-400">{contact.branch ? "· " : ""}Location not added</span>}
          {contact.source && <span className="text-navy-600">· {contact.source}</span>}
          <span className="tabular-nums text-navy-500">· {DATE_FORMAT.format(new Date(contact.createdAt))}</span>
        </div>
      </div>

      {/* Type and stage, with the owner for heads, lined up with the avatar. */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
        {kindPill}
        {stagePill}
        {canAssign && (
          <p className="ml-auto min-w-0 max-w-full truncate text-sm">
            <span className="text-navy-500">Owner </span>
            <span className="font-medium text-navy-800">{contact.assignedTo || "Unassigned"}</span>
          </p>
        )}
      </div>
    </li>
  );
}

/** First letter or digit of the name (or phone) for the avatar; "?" when there is none. */
function initialOf(contact: Contact): string {
  const first = (contact.name || contact.phone || "").trim().charAt(0);
  return /[\p{L}\p{N}]/u.test(first) ? first.toUpperCase() : "?";
}
