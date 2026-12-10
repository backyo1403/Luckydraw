"use client";

import { useCallback, useEffect, useState } from "react";

/** iOS-style bottom sheet on phones, centred dialog on larger screens. */
export function Sheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={onClose} />
      <div className="relative w-full sm:max-w-sm px-2 sm:px-0 pb-[max(env(safe-area-inset-bottom),8px)] sm:pb-0 animate-sheet-up sm:animate-float-up">{children}</div>
    </div>
  );
}

export type AskOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  /** user must type this word to confirm (for destructive actions) */
  requireText?: string;
};

/** Promise-based confirm dialog: `if (await ask({...})) doIt()` */
export function useAsk() {
  const [state, setState] = useState<{ opts: AskOptions; resolve: (v: boolean) => void } | null>(null);
  const [typed, setTyped] = useState("");

  const ask = useCallback(
    (opts: AskOptions) =>
      new Promise<boolean>((resolve) => {
        setTyped("");
        setState({ opts, resolve });
      }),
    [],
  );

  const close = useCallback(
    (v: boolean) => {
      state?.resolve(v);
      setState(null);
    },
    [state],
  );

  const o = state?.opts;
  const blocked = Boolean(o?.requireText && typed.trim().toUpperCase() !== o.requireText);
  const sheet = o ? (
    <Sheet onClose={() => close(false)}>
      <div className="rounded-2xl bg-white overflow-hidden text-center text-[#10333d] shadow-xl">
        <div className="px-5 pt-5 pb-4">
          <div className="text-[17px] font-semibold leading-snug">{o.title}</div>
          {o.message && <p className="mt-1.5 text-[14px] leading-snug text-slate-500">{o.message}</p>}
          {o.requireText && (
            <input
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={`Type ${o.requireText} to confirm`}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="mt-3 w-full h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-center text-[16px] outline-none focus:border-red-400"
            />
          )}
        </div>
        <button
          disabled={blocked}
          onClick={() => close(true)}
          className={`w-full h-14 border-t border-slate-100 text-[17px] font-semibold disabled:opacity-35 ${o.danger ? "text-red-600" : "text-teal"}`}
        >
          {o.confirmLabel ?? "OK"}
        </button>
      </div>
      <button onClick={() => close(false)} className="mt-2 w-full h-14 rounded-2xl bg-white text-[17px] font-semibold text-teal shadow-xl">
        Cancel
      </button>
    </Sheet>
  ) : null;

  return { ask, sheet };
}
