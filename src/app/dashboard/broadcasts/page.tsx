"use client";
/**
 * /dashboard/broadcasts — WhatsApp broadcast list + wizard launcher.
 */
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useBroadcasts } from "@/features/broadcasts/hooks/useBroadcasts";
import BroadcastWizard from "@/features/broadcasts/components/BroadcastWizard";
import BroadcastDetailModal from "@/features/broadcasts/components/BroadcastDetailModal";
import type { Broadcast } from "@/features/broadcasts/api/broadcasts";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: "bg-gray-100 text-gray-600",
    sending: "bg-blue-100 text-blue-700",
    paused: "bg-amber-100 text-amber-700",
    done: "bg-green-100 text-green-700",
    failed: "bg-red-100 text-red-700",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${map[status] ?? "bg-gray-100 text-gray-600"}`}>
      {status}
    </span>
  );
}

function ProgressMini({ bc }: { bc: Broadcast }) {
  const done = bc.sent_count + bc.failed_count;
  const pct = bc.total_count > 0 ? Math.round((done / bc.total_count) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full bg-[#0e4d3a]" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-gray-500">{done}/{bc.total_count}</span>
    </div>
  );
}

export default function BroadcastsPage() {
  const { user } = useAuth();
  const { items, total, page, setPage, pageSize, isLoading, error, reload } = useBroadcasts();

  const [showWizard, setShowWizard] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);

  const canCreate = user?.permissions?.whatsapp_settings?.includes("c") ?? false;

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Broadcasts</h1>
          <p className="text-sm text-gray-500 mt-0.5">Send WhatsApp template messages to an audience</p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowWizard(true)}
            className="px-4 py-2 bg-[#0e4d3a] text-white text-sm font-medium rounded-lg hover:bg-[#0d4234]"
          >
            + New Broadcast
          </button>
        )}
      </div>

      {/* Content */}
      {isLoading && <p className="text-sm text-gray-500">Loading…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!isLoading && items.length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg">No broadcasts yet</p>
          {canCreate && (
            <p className="text-sm mt-1">
              Click <strong>+ New Broadcast</strong> to send your first template campaign.
            </p>
          )}
        </div>
      )}

      {items.length > 0 && (
        <div className="bg-white rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Name</th>
                <th className="px-4 py-3 text-left font-medium hidden sm:table-cell">Template</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-left font-medium hidden md:table-cell">Progress</th>
                <th className="px-4 py-3 text-left font-medium hidden lg:table-cell">Created</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((bc) => (
                <tr key={bc.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => setDetailId(bc.id)}>
                  <td className="px-4 py-3 font-medium text-gray-900 max-w-[200px] truncate">{bc.name}</td>
                  <td className="px-4 py-3 text-gray-600 hidden sm:table-cell">{bc.template_name ?? "—"}</td>
                  <td className="px-4 py-3"><StatusBadge status={bc.status} /></td>
                  <td className="px-4 py-3 hidden md:table-cell"><ProgressMini bc={bc} /></td>
                  <td className="px-4 py-3 text-gray-500 text-xs hidden lg:table-cell">
                    {new Date(bc.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className="text-xs text-[#0e4d3a] hover:underline">View</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t text-sm text-gray-500">
              <span>{total} broadcast{total !== 1 ? "s" : ""}</span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-2 py-1 border rounded disabled:opacity-40 hover:bg-gray-50"
                >
                  Prev
                </button>
                <span className="px-2 py-1">{page} / {totalPages}</span>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-2 py-1 border rounded disabled:opacity-40 hover:bg-gray-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {showWizard && (
        <BroadcastWizard
          onClose={() => setShowWizard(false)}
          onCreated={() => { setShowWizard(false); void reload(); }}
        />
      )}
      {detailId !== null && (
        <BroadcastDetailModal
          broadcastId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={() => { void reload(); }}
        />
      )}
    </div>
  );
}
