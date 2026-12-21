"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { getContact } from "@/features/contacts/api/contacts";
import { getLead } from "@/features/leads/api/leads";
import type { TimelineEvent } from "@/lib/api/staff-locations";
import { EVENT_STYLE } from "./fieldMapModel";
import { addressLabel, reverseGeocode } from "./geocode";
import { formatTime } from "./MissingLocationAlert";

type Pinned = TimelineEvent & { lat: number; lng: number };

/** Where the lead's or contact's own record says they are (typed in when it was added), or "" when nothing is saved. */
async function savedAddress(token: string, event: Pinned): Promise<string> {
  try {
    if (event.entity_type === "contact") {
      const contact = await getContact(token, event.entity_id);
      return [contact.address, contact.district].filter(Boolean).join(", ");
    }
    return ((await getLead(token, event.entity_id)).address ?? "").trim();
  } catch {
    return ""; // no permission or no connection: the popup still shows the GPS place
  }
}

/**
 * What a dot on the map says: what happened, when, the street where the phone was at that moment (from the GPS point),
 * and the address saved on the record, so the two can be compared. It is mounted only while the popup is open, so the
 * lookups run for the dot that was tapped and no other.
 */
export default function EventPopup({ event }: { event: Pinned }) {
  const { token } = useAuth();
  const [gpsPlace, setGpsPlace] = useState<{ text: string | null } | undefined>(undefined);
  const [saved, setSaved] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    void reverseGeocode(event.lat, event.lng).then((text) => { if (!cancelled) setGpsPlace({ text }); });
    if (token) void savedAddress(token, event).then((text) => { if (!cancelled) setSaved(text); });
    return () => { cancelled = true; };
  }, [event, token]);

  const style = EVENT_STYLE[event.type];
  const recordHref = `/dashboard/${event.entity_type === "contact" ? "contacts" : "leads"}/${event.entity_id}`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lng}`;
  const noun = event.entity_type === "contact" ? "contact" : "lead";

  return (
    <div className="fm-popup">
      <p className="fm-popup-kicker" style={{ color: style.color }}>{style.label}</p>
      <p className="fm-popup-title">{event.label}</p>
      <p className="fm-popup-meta">{formatTime(event.timestamp)}</p>
      <p className="fm-popup-field">
        <span className="fm-popup-field-label">Where it happened</span>
        {addressLabel(gpsPlace === undefined ? undefined : { key: "", text: gpsPlace.text })}
      </p>
      {saved ? (
        <p className="fm-popup-field">
          <span className="fm-popup-field-label">Address on the {noun}</span>
          {saved}
        </p>
      ) : null}
      <p className="fm-popup-links">
        <a href={recordHref}>Open {noun}</a>
        <a href={directions} target="_blank" rel="noopener noreferrer">Directions</a>
      </p>
    </div>
  );
}
