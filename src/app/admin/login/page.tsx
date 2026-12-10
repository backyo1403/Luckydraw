"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getBackend } from "@/lib/data";
import { DEMO_PASSWORD } from "@/lib/data/demo";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/admin";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    const b = getBackend();
    setDemo(b.mode === "demo");
    return b.onAuth((u) => {
      if (u?.isAdmin) router.replace(next);
    });
  }, [next, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await getBackend().login(email.trim(), password);
    } catch (err) {
      const msg = (err as Error).message || "";
      setError(msg.toLowerCase().includes("demo") ? msg : "Wrong email or password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh bg-vna flex flex-col justify-center px-safe pt-safe pb-safe">
      <form onSubmit={submit} className="mx-auto w-full max-w-sm rounded-[28px] bg-white p-6 shadow-2xl">
        <img src="/brand/logo-color-compact.png" alt="Vietnam Airlines" className="h-8 w-auto" />
        <h1 className="mt-6 text-xl font-semibold text-teal-dark">Admin sign-in</h1>
        <p className="text-sm text-slate-500">Year End Party · Lucky Draw</p>
        <label className="block mt-5">
          <span className="text-[13px] font-medium text-slate-500">Email</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required={!demo}
            className="mt-1 w-full h-[52px] rounded-2xl border border-slate-200 bg-slate-50 px-4 text-[17px] outline-none focus:border-teal focus:bg-white"
          />
        </label>
        <label className="block mt-3">
          <span className="text-[13px] font-medium text-slate-500">Password</span>
          <input
            type="password"
            autoComplete="current-password"
            enterKeyHint="go"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="mt-1 w-full h-[52px] rounded-2xl border border-slate-200 bg-slate-50 px-4 text-[17px] outline-none focus:border-teal focus:bg-white"
          />
        </label>
        {error && <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[15px] text-red-700">{error}</div>}
        {demo && (
          <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Demo mode (Firebase not connected): any email, password <b>{DEMO_PASSWORD}</b>
          </div>
        )}
        <button disabled={busy} className="mt-6 w-full min-h-[54px] rounded-2xl bg-teal text-[17px] text-white font-semibold active:scale-[.99] disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
