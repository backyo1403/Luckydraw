"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { EVENT } from "@/lib/config";
import { appUrl } from "@/lib/urls";

export default function QrPage() {
  const [qr, setQr] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = appUrl("/checkin");
    setUrl(u);
    QRCode.toDataURL(u, { margin: 1, width: 900, errorCorrectionLevel: "H", color: { dark: "#064a5c" } }).then(setQr);
  }, []);
  return (
    <main className="min-h-dvh bg-vna text-white flex flex-col items-center justify-center p-8 print:bg-white print:text-black">
      <img src="/brand/logo-white-full.png" alt="Vietnam Airlines" className="h-12 w-auto print:hidden" />
      <img src="/brand/logo-color-full.png" alt="Vietnam Airlines" className="h-12 w-auto hidden print:block" />
      <div className="mt-8 text-gold-light print:text-[#9c7a2c] tracking-[.35em] text-sm font-semibold">
        FLIGHT {EVENT.flight} · {EVENT.dateLong}
      </div>
      <h1 className="mt-2 text-4xl font-semibold text-center">Scan to check in</h1>
      <p className="mt-1 text-white/70 print:text-slate-500">Use your phone camera to get your boarding pass</p>
      <div className="mt-8 rounded-[28px] bg-white p-6 shadow-2xl relative">
        {qr ? <img src={qr} alt="QR check-in" className="w-[min(70vw,60vh)] h-auto" /> : <div className="w-[min(70vw,60vh)] aspect-square" />}
        <img
          src="/brand/lotus-gold.png"
          alt=""
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[14%] bg-white rounded-xl p-2"
        />
      </div>
      <div className="mt-5 text-white/60 print:text-slate-500 text-sm">{url}</div>
      <button onClick={() => window.print()} className="mt-6 rounded-xl gold-band px-6 py-3 font-semibold print:hidden">
        Print QR code
      </button>
    </main>
  );
}
