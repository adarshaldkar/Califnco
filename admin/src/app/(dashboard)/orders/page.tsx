"use client";

import { useState } from "react";
import { Activity, MapPin, RefreshCw } from "lucide-react";
import { useAdminAuth } from "@/features/auth/use-admin-auth";
import { useLiveOrders } from "@/features/orders/use-live-orders";
import { adminFetch } from "@/lib/client-api";

const NEXT_ORDER_STATUS: Record<string, string[]> = {
  PLACED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

function formatInr(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

export default function LiveOrdersPage() {
  const { isAuthorizedAdmin } = useAdminAuth();
  const { orders, loading, error } = useLiveOrders(isAuthorizedAdmin);
  const [roleFilter, setRoleFilter] = useState<"all" | "customer" | "dealer">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const visibleOrders = orders.filter(
    (o) => roleFilter === "all" || o.buyerRole === roleFilter
  );

  async function handleStatusUpdate(orderId: string, nextStatus: string) {
    setBusyId(orderId);
    setActionError(null);
    try {
      await adminFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: "PATCH",
        body: { orderStatus: nextStatus },
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update order status.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Live Orders</h1>
          <p className="text-sm text-slate-500">
            Real-time Firestore listener (recent 50 orders — updates automatically without refresh)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={roleFilter}
            onChange={(e) =>
              setRoleFilter(e.target.value as "all" | "customer" | "dealer")
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">All Buyers</option>
            <option value="customer">Customer Only</option>
            <option value="dealer">Dealer (B2B) Only</option>
          </select>
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-medium text-amber-800">
            Razorpay Test Mode
          </div>
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-medium text-emerald-800">
            <Activity className="h-3.5 w-3.5 animate-pulse" />
            Firestore Live Sync Active
          </div>
        </div>
      </header>

      {(error || actionError) && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error ?? actionError}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
          <RefreshCw className="h-4 w-4 animate-spin" /> Subscribing to Firestore orders...
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No orders matching this filter yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Buyer</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Order Lifecycle</th>
                <th className="px-4 py-3">Delivery Location</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleOrders.map((order) => {
                const nextOptions = NEXT_ORDER_STATUS[order.orderStatus] ?? [];
                return (
                  <tr key={order.orderId} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-semibold text-teal-800 whitespace-nowrap">
                      {order.orderId}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{order.buyerName}</div>
                      <span
                        className={`inline-block mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          order.buyerRole === "dealer"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {order.buyerRole}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {order.itemSnapshots.map((item) => (
                        <div key={item.sku} className="text-xs">
                          {item.qty}× {item.name}
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {formatInr(order.totalPaise)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          order.paymentStatus === "VERIFIED_CAPTURED"
                            ? "bg-emerald-50 text-emerald-700"
                            : order.paymentStatus === "REQUIRES_REVIEW"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {order.paymentStatus}
                      </span>
                      <div className="mt-1 font-mono text-[10px] text-slate-400">
                        {order.providerPaymentId}
                      </div>
                    </td>
                    <td className="px-4 py-3 space-y-1.5">
                      <div>
                        <span className="inline-flex rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                          {order.orderStatus}
                        </span>
                      </div>
                      {nextOptions.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {nextOptions.map((opt) => (
                            <button
                              key={opt}
                              disabled={busyId === order.orderId}
                              onClick={() => handleStatusUpdate(order.orderId, opt)}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                            >
                              → {opt}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                      {order.addressSnapshot?.city ? (
                        <div className="flex items-start gap-1">
                          <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0 text-teal-600" />
                          <span>
                            {order.addressSnapshot.line1}, {order.addressSnapshot.city} -{" "}
                            {order.addressSnapshot.pin}
                          </span>
                        </div>
                      ) : (
                        "—"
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
