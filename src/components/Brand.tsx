"use client";

import { useEffect, useState } from "react";
import { getBackend } from "@/lib/data";

export function DemoBadge({ inline }: { inline?: boolean }) {
  const [demo, setDemo] = useState(false);
  useEffect(() => setDemo(getBackend().mode === "demo"), []);
  if (!demo) return null;
  if (inline)
    return <span className="inline-block whitespace-nowrap rounded-full bg-amber-400 px-2 py-px text-[10px] font-semibold text-amber-950">DEMO MODE</span>;
  return (
    <div
      className="pointer-events-none fixed left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400/90 px-2.5 py-0.5 text-[10px] font-semibold text-amber-950 shadow"
      style={{ top: "calc(env(safe-area-inset-top) + 4px)" }}
    >
      DEMO MODE · Firebase not connected
    </div>
  );
}

export function TopLogo() {
  return (
    <div className="flex justify-center pt-safe">
      <img src="/brand/logo-white-full.png" alt="Vietnam Airlines" className="mt-5 h-8 sm:h-11 w-auto" />
    </div>
  );
}
