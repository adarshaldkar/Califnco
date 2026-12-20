"use client";

import { useEffect, useState } from "react";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import { CheckCircle2, XCircle } from "lucide-react";
import { useAdminAuth } from "@/features/auth/use-admin-auth";
import { adminFetch } from "@/lib/client-api";
import { clientDb } from "@/lib/firebase-client";

interface DealerApplication {
  uid: string;
  applicantName: string;
  email: string;
  phone: string;
  businessName: string;
  gstNumber: string | null;
  state: "PENDING" | "APPROVED" | "REJECTED";
  decisionReason: string | null;
}

export default function DealersPage() {
  const { isAuthorizedAdmin } = useAdminAuth();
  const [applications, setApplications] = useState<DealerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const q = query(
      collection(clientDb(), "dealerApplications"),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setApplications(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              uid: String(data.uid ?? d.id),
              applicantName: String(data.applicantName ?? ""),
              email: String(data.email ?? ""),
              phone: String(data.phone ?? ""),
              businessName: String(data.businessName ?? ""),
              gstNumber: data.gstNumber ? String(data.gstNumber) : null,
              state: (data.state as DealerApplication["state"]) ?? "PENDING",
              decisionReason: data.decisionReason ? String(data.decisionReason) : null,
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

  async function decide(uid: string, decision: "APPROVED" | "REJECTED") {
    setBusyUid(uid);
    setError(null);
    try {
      await adminFetch(`/api/admin/dealers/${encodeURIComponent(uid)}/decision`, {
        method: "POST",
        body: {
          decision,
          reason:
            decision === "APPROVED"
              ? "Verified business credentials; wholesale access granted."
              : "Business details could not be verified.",
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed.");
    } finally {
      setBusyUid(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dealer Approvals</h1>
        <p className="text-sm text-slate-500">
          Approving a dealer atomically activates their B2B role and unlocks protected wholesale pricing.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading dealer applications...
        </div>
      ) : applications.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No dealer applications submitted yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Applicant</th>
                <th className="px-4 py-3">GST</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applications.map((app) => (
                <tr key={app.uid}>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {app.businessName}
                  </td>
                  <td className="px-4 py-3">
                    <div>{app.applicantName}</div>
                    <div className="text-xs text-slate-500">
                      {app.email} • {app.phone}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {app.gstNumber ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        app.state === "APPROVED"
                          ? "bg-emerald-50 text-emerald-700"
                          : app.state === "REJECTED"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {app.state}
                    </span>
                    {app.decisionReason && (
                      <div className="mt-1 text-xs text-slate-500 max-w-xs">
                        {app.decisionReason}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {app.state === "PENDING" ? (
                      <div className="flex items-center gap-2">
                        <button
                          disabled={busyUid === app.uid}
                          onClick={() => decide(app.uid, "APPROVED")}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          disabled={busyUid === app.uid}
                          onClick={() => decide(app.uid, "REJECTED")}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Reviewed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
