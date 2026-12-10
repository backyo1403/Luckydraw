"use client";

import { EVENT } from "@/lib/config";
import { appHref } from "@/lib/urls";
import { DemoBadge } from "./Brand";

const ITEMS = [
  { href: "/checkin", icon: "✈️", title: "Guest check-in", desc: "Check in, create your avatar and get your boarding pass." },
  { href: "/admin", icon: "🔐", title: "Admin", desc: "Guest list and lucky draw. Sign in with email and password." },
  { href: "/screen", icon: "🖥️", title: "Presentation screen", desc: "The 3D show for the big screen." },
  { href: "/qr", icon: "▦", title: "QR code", desc: "Show or print the QR code guests scan to check in." },
] as const;

/** Start page: the four entry points of the app */
export default function HomeHub() {
  return (
    <main className="min-h-dvh bg-vna text-white px-safe">
      <DemoBadge />
      <div className="mx-auto max-w-3xl px-5 pb-12 pt-safe">
        <img src="/brand/logo-white-full.png" alt="Vietnam Airlines" className="mt-8 h-9 sm:h-11 w-auto" />
        <div className="mt-8 text-[12px] font-semibold tracking-[0.25em] text-[#ecd08a]">
          FLIGHT {EVENT.flight} · {EVENT.dateLong}
        </div>
        <h1 className="mt-2 text-[28px] sm:text-4xl font-semibold leading-tight">Year End Party · Lucky Draw</h1>
        <p className="mt-2 text-white/70">
          {EVENT.from} ✈ {EVENT.to} · {EVENT.gate}
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {ITEMS.map((it) => (
            <a
              key={it.href}
              href={appHref(it.href)}
              className="group flex items-start gap-4 rounded-2xl bg-white p-5 text-[#10333d] shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99]"
            >
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#e8f3f4] text-2xl">{it.icon}</div>
              <div className="min-w-0">
                <div className="text-[18px] font-semibold text-[#064a5c]">
                  {it.title} <span className="text-[#b08a35] transition group-hover:translate-x-0.5 inline-block">→</span>
                </div>
                <div className="mt-0.5 text-[14px] leading-snug text-slate-500">{it.desc}</div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </main>
  );
}
