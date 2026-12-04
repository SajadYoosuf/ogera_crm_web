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
    <div role="status" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <p className="font-semibold">Location not received from {staff.length} checked-in staff</p>
      <ul className="mt-1.5 flex flex-wrap gap-2">
        {staff.map((member) => (
          <li key={member.userId}>
            <button
              type="button"
              onClick={() => onSelect(member.userId)}
              className="rounded-[8px] border border-red-200 bg-white px-2.5 py-1 text-[12px] hover:bg-red-100"
            >
              {member.name} · since {formatTime(member.missingSince ?? null)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
