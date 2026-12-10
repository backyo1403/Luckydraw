"use client";

import { getBackend } from "@/lib/data";
import { useAdmin } from "@/lib/useAdmin";
import type { AuthUser } from "@/lib/data/types";

/** Renders children only when signed in with an admin account */
export function AdminGate({ children, dark }: { children: (u: NonNullable<AuthUser>) => React.ReactNode; dark?: boolean }) {
  const user = useAdmin();
  if (user === undefined || user === null)
    return <main className={`min-h-dvh grid place-items-center ${dark ? "bg-black text-white/60" : "text-slate-500"}`}>Checking sign-in…</main>;
  if (!user.isAdmin)
    return (
      <main className="min-h-dvh grid place-items-center p-6">
        <div className="max-w-md rounded-2xl bg-white p-6 shadow text-sm text-slate-700">
          <h1 className="text-lg font-semibold text-teal-dark">This account is not an admin yet</h1>
          <p className="mt-2">
            Signed in as <b>{user.email}</b>, but this account has no admin rights. In Firebase Console ›
            Firestore, create a document in the <code className="bg-slate-100 px-1">admins</code> collection with this Document ID:
          </p>
          <code className="mt-2 block break-all rounded bg-slate-100 p-2 text-xs">{user.uid}</code>
          <p className="mt-2">Then reload this page.</p>
          <button onClick={() => getBackend().logout()} className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-white">
            Sign out
          </button>
        </div>
      </main>
    );
  return <>{children(user)}</>;
}
