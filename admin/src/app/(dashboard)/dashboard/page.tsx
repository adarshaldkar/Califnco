"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { PackageCheck, Users, Wrench } from "lucide-react";
import { useAdminAuth } from "@/features/auth/use-admin-auth";
import { clientDb } from "@/lib/firebase-client";

export default function AdminDashboardPage() {
  const { isAuthorizedAdmin } = useAdminAuth();
  const [recentOrdersCount, setRecentOrdersCount] = useState(0);
  const [todayOrdersCount, setTodayOrdersCount] = useState(0);
  const [pendingDealersCount, setPendingDealersCount] = useState(0);
  const [openServicesCount, setOpenServicesCount] = useState(0);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const db = clientDb();

    const ordersQ = query(
      collection(db, "orders"),
      orderBy("createdAt", "desc"),
      limit(100)
    );
    const unsubOrders = onSnapshot(ordersQ, (snap) => {
      setRecentOrdersCount(snap.size);
      const nowIstDate = new Date(Date.now() + 330 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      let today = 0;
      for (const d of snap.docs) {
        const ts = d.data().createdAt?.toDate?.() as Date | undefined;
        if (ts) {
          const istDay = new Date(ts.getTime() + 330 * 60 * 1000)
            .toISOString()
            .slice(0, 10);
          if (istDay === nowIstDate) today++;
        }
      }
      setTodayOrdersCount(today);
    });

    const dealersQ = query(
      collection(db, "dealerApplications"),
      where("state", "==", "PENDING"),
      limit(50)
    );
    const unsubDealers = onSnapshot(dealersQ, (snap) => {
      setPendingDealersCount(snap.size);
    });

    const servicesQ = query(
      collection(db, "serviceBookings"),
      where("state", "in", ["REQUESTED", "CONFIRMED", "IN_PROGRESS"]),
      limit(50)
    );
    const unsubServices = onSnapshot(servicesQ, (snap) => {
      setOpenServicesCount(snap.size);
    });

    return () => {
      unsubOrders();
      unsubDealers();
      unsubServices();
    };
  }, [isAuthorizedAdmin]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Operations Overview</h1>
        <p className="text-sm text-slate-500">
          Real-time bounded Firestore counts (IST date boundary) — no static metrics.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/orders"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-400 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Today&apos;s Orders (IST)
            </span>
            <PackageCheck className="h-5 w-5 text-teal-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {todayOrdersCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Recent snapshot pool: {recentOrdersCount} orders
          </div>
        </Link>

        <Link
          href="/dealers"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-400 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Pending Dealers
            </span>
            <Users className="h-5 w-5 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {pendingDealersCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Click to approve or reject B2B accounts
          </div>
        </Link>

        <Link
          href="/service-desk"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-400 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Open Service Tickets
            </span>
            <Wrench className="h-5 w-5 text-indigo-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {openServicesCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Requested, Confirmed &amp; In-Progress
          </div>
        </Link>
      </div>
    </div>
  );
}
