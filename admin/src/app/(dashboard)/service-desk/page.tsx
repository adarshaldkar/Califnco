"use client";

import { useEffect, useState } from "react";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import { useAdminAuth } from "@/features/auth/use-admin-auth";
import { adminFetch } from "@/lib/client-api";
import { clientDb } from "@/lib/firebase-client";

interface ServiceTicket {
  bookingId: string;
  buyerName: string;
  buyerPhone: string;
  type: string;
  productName: string;
  preferredDate: string;
  preferredSlot: string;
  issueNotes: string;
  state: string;
  customerNote?: string;
}

const NEXT_SERVICE_STATE: Record<string, string[]> = {
  REQUESTED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export default function ServiceDeskPage() {
  const { isAuthorizedAdmin } = useAdminAuth();
  const [tickets, setTickets] = useState<ServiceTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const q = query(
      collection(clientDb(), "serviceBookings"),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setTickets(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              bookingId: String(data.bookingId ?? d.id),
              buyerName: String(data.buyerName ?? ""),
              buyerPhone: String(data.buyerPhone ?? ""),
              type: String(data.type ?? ""),
              productName: String(data.productName ?? ""),
              preferredDate: String(data.preferredDate ?? ""),
              preferredSlot: String(data.preferredSlot ?? ""),
              issueNotes: String(data.issueNotes ?? ""),
              state: String(data.state ?? "REQUESTED"),
              customerNote: data.customerNote ? String(data.customerNote) : undefined,
            };
          })
        );
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [isAuthorizedAdmin]);

  async function updateTicket(bookingId: string, nextState: string) {
    setBusyId(bookingId);
    setError(null);
    try {
      await adminFetch(
        `/api/admin/services/${encodeURIComponent(bookingId)}/status`,
        {
          method: "PATCH",
          body: {
            state: nextState,
            customerNote: `Service ticket updated to ${nextState}.`,
            adminPrivateNote: `Updated via Admin Service Desk to ${nextState}`,
          },
        }
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Service update failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Service Desk</h1>
        <p className="text-sm text-slate-500">
          Manage customer installations, filter replacements, and repair bookings. Private internal notes remain isolated from customer reads.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading service requests...
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No service bookings submitted yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Booking ID</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Service &amp; Product</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3">State &amp; Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((t) => {
                const nextOptions = NEXT_SERVICE_STATE[t.state] ?? [];
                return (
                  <tr key={t.bookingId}>
                    <td className="px-4 py-3 font-mono font-semibold text-teal-800 whitespace-nowrap">
                      {t.bookingId}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{t.buyerName}</div>
                      <div className="text-xs text-slate-500">{t.buyerPhone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{t.type}</div>
                      <div className="text-xs text-slate-600">{t.productName}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{t.issueNotes}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      <div>{t.preferredDate}</div>
                      <div>{t.preferredSlot}</div>
                    </td>
                    <td className="px-4 py-3 space-y-1.5">
                      <div>
                        <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                          {t.state}
                        </span>
                      </div>
                      {nextOptions.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {nextOptions.map((opt) => (
                            <button
                              key={opt}
                              disabled={busyId === t.bookingId}
                              onClick={() => updateTicket(t.bookingId, opt)}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                            >
                              → {opt}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
