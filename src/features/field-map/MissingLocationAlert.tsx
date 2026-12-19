import type { LiveStaff } from "@/lib/api/staff-locations";
import { parseApiDate } from "@/lib/date-time";

export const formatTime = (value: string | null) => {
  const parsed = parseApiDate(value);
  return parsed
    ? new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(parsed)
    : "—";
};

/** Checked-in staff whose location stopped arriving. Renders nothing when there are none. */
export function MissingLocationAlert({
  staff,
  onSelect,
}: {
  staff: LiveStaff[];
  onSelect: (userId: number) => void;
}) {
  if (staff.length === 0) return null;
  return (
    <div role="status" className="rounded-control border border-danger-200 bg-danger-50 px-3.5 py-3 text-sm text-danger-700">
      <p className="text-[13px] font-semibold">Location not received from {staff.length} checked-in staff</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {staff.map((member) => (
          <li key={member.userId}>
            <button
              type="button"
              onClick={() => onSelect(member.userId)}
              className="tap inline-flex min-h-8 items-center rounded-control border border-danger-200 bg-white px-2.5 text-[12.5px] font-medium hover:bg-danger-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-danger-600/30"
            >
              {member.name} · since {formatTime(member.missingSince ?? null)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
