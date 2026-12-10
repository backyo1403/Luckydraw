"use client";

import dynamic from "next/dynamic";
import { AdminGate } from "@/components/AdminGate";

const ScreenApp = dynamic(() => import("@/components/screen/ScreenApp"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 bg-black grid place-items-center text-white/50">Loading 3D scene…</div>,
});

export default function ScreenPage() {
  return <AdminGate dark>{() => <ScreenApp />}</AdminGate>;
}
