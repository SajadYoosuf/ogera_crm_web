"use client";

/**
 * A contact's page: /dashboard/contacts/{id}. Same frame as the sale and quote pages (top bar, back link,
 * then the record). `?tab=followups` (and the other tab names) opens that tab first, for links from Tasks.
 *
 * The contact is read in the list shape (stage, owner, creator, source names), which GET /contacts/{id}
 * does not carry: the page reads the phone from GET /contacts/{id}, then finds the row by phone in the list,
 * so it also gets the list's visibility rules.
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { toast } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { getContact, listContacts } from "@/features/contacts/api/contacts";
import ContactDialogs from "@/features/contacts/components/ContactDialogs";
import ContactRecord, { type ContactTab } from "@/features/contacts/components/ContactRecord";
import { useContactActions } from "@/features/contacts/hooks/useContactActions";
import { useContactLookups } from "@/features/contacts/hooks/useContactLookups";
import { fromApi, type Contact } from "@/features/contacts/utils";

const TABS: ContactTab[] = ["history", "activity", "followups", "quotations", "purchases"];
const CARD = "rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:p-5";

export default function ContactDetailView({ contactIdParam }: { contactIdParam: string }) {
  const contactId = Number(contactIdParam);
  const idIsValid = Number.isInteger(contactId) && contactId > 0;
  const { token } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as ContactTab | null;
  // Opened from the Deals board: the back link returns there.
  const back = searchParams.get("from") === "deals" ? { href: "/dashboard/pipeline", label: "Back to deals" } : { href: "/dashboard/contacts", label: "Back to contacts" };
  const initialTab = tabParam && TABS.includes(tabParam) ? tabParam : undefined;

  const [contact, setContact] = useState<Contact | null>(null);
  const [loading, setLoading] = useState(idIsValid);
  const [loadError, setLoadError] = useState<{ title: string; message: string } | null>(null);

  /** Reads the contact in the list shape. Throws a 404 ApiError when it is gone or out of reach. */
  const fetchContact = useCallback(async (): Promise<Contact> => {
    if (!token) throw new ApiError("invalid_credentials", "Sign in again.", 401);
    const detail = await getContact(token, contactId);
    const page = await listContacts(token, { search: detail.phone, limit: 100 });
    const row = page.items.find((item) => item.id === contactId);
    if (!row) throw new ApiError("unknown", "", 404);
    return fromApi(row);
  }, [token, contactId]);

  const showError = (caught: unknown) => {
    if (caught instanceof ApiError && (caught.status === 404 || caught.status === 403)) {
      setLoadError({ title: "Contact not found", message: "This contact does not exist, or you do not have access to it." });
    } else {
      setLoadError({ title: "Could not load this contact", message: caught instanceof ApiError ? caught.message : "Check your connection and try again." });
    }
  };

  useEffect(() => {
    if (!token || !idIsValid) return;
    let cancelled = false;
    fetchContact()
      .then((next) => { if (!cancelled) { setContact(next); setLoadError(null); } })
      .catch((caught) => { if (!cancelled) showError(caught); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, idIsValid, fetchContact]);

  /** Re-reads after an edit or delete. Returns false when the contact is gone. */
  const reload = async (): Promise<boolean> => {
    try {
      setContact(await fetchContact());
      return true;
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 404 || caught.status === 403)) return false;
      showError(caught);
      return true;
    }
  };

  const lookups = useContactLookups();
  const actions = useContactActions({
    leadSources: lookups.leadSources, consumerFields: lookups.consumerFields, partnerFields: lookups.partnerFields,
    // After an edit, show the saved values; after a delete, the contact is gone, so go back to the list.
    onChanged: async () => {
      const name = contact?.name || contact?.phone || "Contact";
      const stillThere = await reload();
      if (stillThere) toast.success("Contact saved.");
      else { toast.success(`${name} deleted.`); router.push("/dashboard/contacts"); }
    },
  });

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={`${PAGE_TOP_BAR_TITLE} min-w-0 gap-3`}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">{contact ? contact.name || contact.phone : "Contact"}</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <BackLink sticky href={back.href} label={back.label} />

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        {(!idIsValid || loadError) && !contact && (
          <div role="alert" className={CARD}>
            <h2 className="text-sm font-semibold text-navy-900">{loadError?.title ?? "Contact not found"}</h2>
            <p className="mt-1 text-sm text-navy-500">{loadError?.message ?? "This contact does not exist, or you do not have access to it."}</p>
            <Link href="/dashboard/contacts" className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline">Back to contacts</Link>
          </div>
        )}

        {idIsValid && loading && !contact && (
          <div role="status" aria-label="Loading contact" aria-busy="true" className="space-y-4">
            <div className="h-44 animate-pulse rounded-card bg-navy-100" />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="h-72 animate-pulse rounded-card bg-navy-100" />
              <div className="h-40 animate-pulse rounded-card bg-navy-100" />
            </div>
          </div>
        )}

        {contact && (
          <ContactRecord
            key={contact.id}
            contact={contact}
            initialTab={initialTab}
            onEdit={(c) => actions.openEditor(c)}
            onDelete={(c) => { actions.setFormError(""); actions.setDeleteTarget(c); }}
          />
        )}
      </main>

      <ContactDialogs actions={actions} lookups={lookups} />
    </div>
  );
}
