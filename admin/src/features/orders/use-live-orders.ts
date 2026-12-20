"use client";

import { useEffect, useState } from "react";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  type Timestamp,
} from "firebase/firestore";
import { clientDb } from "@/lib/firebase-client";

export interface LiveOrderItem {
  sku: string;
  name: string;
  qty: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  pricingTier: string;
}

export interface LiveOrder {
  orderId: string;
  buyerUid: string;
  buyerRole: "customer" | "dealer";
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  totalPaise: number;
  orderStatus: string;
  paymentStatus: string;
  providerOrderId: string;
  providerPaymentId: string;
  itemSnapshots: LiveOrderItem[];
  addressSnapshot?: {
    line1?: string;
    city?: string;
    state?: string;
    pin?: string;
    latitude?: number;
    longitude?: number;
  };
  createdAt?: Timestamp | null;
}

export function useLiveOrders(enabled: boolean) {
  const [orders, setOrders] = useState<LiveOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const q = query(
      collection(clientDb(), "orders"),
      orderBy("createdAt", "desc"),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: LiveOrder[] = snapshot.docs.map((doc) => {
          const d = doc.data();
          return {
            orderId: String(d.orderId ?? doc.id),
            buyerUid: String(d.buyerUid ?? ""),
            buyerRole: d.buyerRole === "dealer" ? "dealer" : "customer",
            buyerName: String(d.buyerName ?? "Customer"),
            buyerEmail: String(d.buyerEmail ?? ""),
            buyerPhone: String(d.buyerPhone ?? ""),
            totalPaise: Number(d.totalPaise ?? 0),
            orderStatus: String(d.orderStatus ?? "PLACED"),
            paymentStatus: String(d.paymentStatus ?? "PENDING"),
            providerOrderId: String(d.providerOrderId ?? ""),
            providerPaymentId: String(d.providerPaymentId ?? ""),
            itemSnapshots: Array.isArray(d.itemSnapshots) ? d.itemSnapshots : [],
            addressSnapshot: d.addressSnapshot,
            createdAt: d.createdAt ?? null,
          };
        });
        setOrders(next);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  return {
    orders: enabled ? orders : [],
    loading: enabled ? loading : false,
    error: enabled ? error : null,
  };
}
