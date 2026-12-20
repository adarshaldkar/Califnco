import { clientAuth } from "./firebase-client";

export async function adminFetch<T = Record<string, unknown>>(
  path: string,
  options: { method?: "GET" | "POST" | "PATCH"; body?: unknown } = {}
): Promise<T> {
  const user = clientAuth().currentUser;
  if (!user) {
    throw new Error("Admin session expired. Please sign in again.");
  }
  const token = await user.getIdToken();
  const res = await fetch(path, {
    method: options.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: { message?: string };
  } & T;

  if (!res.ok) {
    throw new Error(data.error?.message ?? `Request failed (${res.status})`);
  }
  return data;
}
