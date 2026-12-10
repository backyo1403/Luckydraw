"use client";

import dynamic from "next/dynamic";

// The presentation screen needs no sign-in: it only shows the live state and reveals the result.
const ScreenApp = dynamic(() => import("@/components/screen/ScreenApp"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 bg-black grid place-items-center text-white/50">Loading 3D scene…</div>,
});

export default function ScreenPage() {
  return <ScreenApp />;
}
