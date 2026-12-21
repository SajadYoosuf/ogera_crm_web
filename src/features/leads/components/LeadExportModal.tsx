"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import DateRangePicker from "@/components/DateRangePicker";
import SelectField from "@/components/SelectField";
import { Button, Modal } from "@/components/ui";
import { ApiError } from "@/lib/api/auth";
import { listLeads, type LeadStatusOption } from "@/features/leads/api/leads";
import { downloadLeadsExport, type LeadExportFilters, type LeadExportFormat } from "@/features/leads/api/leadsIo";

const FORMATS: { value: LeadExportFormat; label: string; hint: string }[] = [
  { value: "xlsx", label: "Excel", hint: "Formatted sheet" },
  { value: "csv", label: "CSV", hint: "Plain data" },
];

/** Export dialog. `initial` is the filter set already applied on the Leads page; staff can adjust the date range, status and source here. */
export default function LeadExportModal({ initial, extraFilterCount, statuses, sources, onClose }: {
  initial: LeadExportFilters; extraFilterCount: number; statuses: LeadStatusOption[]; sources: { id: number; name: string }[]; onClose: () => void;
}) {
  const { token } = useAuth();
  const [filters, setFilters] = useState<LeadExportFilters>(initial);
  const [format, setFormat] = useState<LeadExportFormat>("xlsx");
  // The count remembers which filters it was fetched for, so "counting" is derived and never set from an effect.
  const [counted, setCounted] = useState<{ key: string; total: number | null }>({ key: "", total: null });
  const filterKey = JSON.stringify(filters);
  const isCurrent = counted.key === filterKey;
  const count = isCurrent ? counted.total : null;
  const countFailed = isCurrent && counted.total === null;
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState("");

  // "N leads will be exported" follows the filters, so nobody downloads a surprise.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listLeads(token, {
      limit: 1, status: filters.status, source_id: filters.source_id, assigned_to: filters.assigned_to, created_by: filters.created_by,
      search: filters.search, date_from: filters.date_from, date_to: filters.date_to,
    }).then((result) => { if (!cancelled) setCounted({ key: filterKey, total: result.total }); })
      .catch(() => { if (!cancelled) setCounted({ key: filterKey, total: null }); });
    return () => { cancelled = true; };
  }, [filters, filterKey, token]);

  const change = (patch: Partial<LeadExportFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const limit = 20000;
  const tooMany = count !== null && count > limit;

  const download = async () => {
    if (!token) { setError("Your session has expired. Please sign in again."); return; }
    setIsDownloading(true);
    setError("");
    try {
      await downloadLeadsExport(token, format, filters);
      onClose();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The download failed. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      busy={isDownloading}
      title="Export leads"
      description="Choose what to include. The list on the page is not changed."
      footer={
        <>
          <Button disabled={isDownloading} onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={isDownloading} disabled={tooMany || count === 0} onClick={() => void download()}>
            {isDownloading ? "Preparing file…" : `Download ${FORMATS.find((item) => item.value === format)?.label}`}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-navy-700">Created between</span>
          <DateRangePicker bare label="Created between" from={filters.date_from ?? ""} to={filters.date_to ?? ""} className="w-full"
            onChange={(from, to) => change({ date_from: from || undefined, date_to: to || undefined })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Status" value={filters.status ?? ""}
            options={[{ value: "", label: "All statuses" }, ...statuses.map((s) => ({ value: s.value, label: s.label })), { value: "converted", label: "Converted" }]}
            onChange={(value) => change({ status: value || undefined })} />
          <SelectField label="Source" value={filters.source_id ? String(filters.source_id) : ""}
            options={[{ value: "", label: "All sources" }, ...sources.map((item) => ({ value: String(item.id), label: item.name }))]}
            onChange={(value) => change({ source_id: value ? Number(value) : undefined })} />
        </div>
        {extraFilterCount > 0 && <p className="text-[13px] text-navy-500">Also applying {extraFilterCount} filter{extraFilterCount > 1 ? "s" : ""} from the Leads page.</p>}

        <fieldset>
          <legend className="text-[13px] font-medium text-navy-700">Format</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {FORMATS.map((item) => (
              <label key={item.value} className={`cursor-pointer rounded-control border px-3 py-2.5 text-center transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-brand-600/35 ${format === item.value ? "border-brand-600 bg-brand-50 text-brand-800" : "border-navy-200 text-navy-700 hover:bg-navy-50"}`}>
                <input type="radio" name="lead-export-format" value={item.value} checked={format === item.value} onChange={() => setFormat(item.value)} className="sr-only" />
                <span className="block text-sm font-semibold">{item.label}</span>
                <span className="block text-[11px] leading-tight text-navy-500">{item.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <p role="status" className={`rounded-control px-3 py-2.5 text-sm font-medium ${tooMany || count === 0 ? "bg-warning-50 text-warning-600" : "bg-navy-50 text-navy-700"}`}>
          {countFailed ? "Couldn't count the leads, but you can still export."
            : count === null ? "Counting leads…"
            : count === 0 ? "No leads match these filters."
            : tooMany ? `${count.toLocaleString("en-IN")} leads match. ${format.toUpperCase()} holds at most ${limit.toLocaleString("en-IN")}; narrow the filters.`
            : `${count.toLocaleString("en-IN")} lead${count === 1 ? "" : "s"} will be exported.`}
        </p>
        {error && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-600">{error}</p>}
      </div>
    </Modal>
  );
}
