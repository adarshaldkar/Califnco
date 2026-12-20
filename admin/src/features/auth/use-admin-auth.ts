"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { clientAuth, clientDb } from "@/lib/firebase-client";

export interface AdminAuthState {
  loading: boolean;
  user: User | null;
  isAuthorizedAdmin: boolean;
  adminName: string;
  error: string | null;
}

export function useAdminAuth() {
  const [state, setState] = useState<AdminAuthState>({
    loading: true,
    user: null,
    isAuthorizedAdmin: false,
    adminName: "",
    error: null,
  });

  useEffect(() => {
    const auth = clientAuth();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setState({
          loading: false,
          user: null,
          isAuthorizedAdmin: false,
          adminName: "",
          error: null,
        });
        return;
      }

      try {
        const snap = await getDoc(doc(clientDb(), "users", user.uid));
        const data = snap.data();
        const isAdmin =
          snap.exists() && data?.role === "admin" && data?.status === "active";

        setState({
          loading: false,
          user,
          isAuthorizedAdmin: isAdmin,
          adminName: String(data?.name ?? user.email ?? "Admin"),
          error: isAdmin
            ? null
            : "Signed-in account does not have active administrator privileges.",
        });
      } catch (err) {
        setState({
          loading: false,
          user,
          isAuthorizedAdmin: false,
          adminName: "",
          error: err instanceof Error ? err.message : "Failed to verify admin role.",
        });
      }
    });

    return () => unsubscribe();
  }, []);

  const logout = async () => {
    await signOut(clientAuth());
  };

  return { ...state, logout };
}
