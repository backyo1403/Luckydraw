"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import { toBlob } from "html-to-image";
import { getBackend, type Guest } from "@/lib/data";
import { GREETING, EVENT } from "@/lib/config";
import { BoardingPassLandscape, BoardingPassPortrait } from "@/components/BoardingPass";
import { DemoBadge, TopLogo } from "@/components/Brand";
import { ScaledBox } from "@/components/ScaledBox";
import { setMyGuest } from "@/lib/myGuest";
import { stripDiacritics } from "@/lib/names";
import { appUrl } from "@/lib/urls";

type Png = { blob: Blob; url: string; file: File };

const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
const isMobile = () => typeof navigator !== "undefined" && (isIOS() || /Android|Mobi/i.test(navigator.userAgent));

export default function PassView() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const [guest, setGuest] = useState<Guest | null | undefined>(undefined);
  const [qr, setQr] = useState("");
  const [png, setPng] = useState<Png | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [ios, setIos] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => setIos(isIOS()), []);

  useEffect(() => {
    let alive = true;
    getBackend()
      .getGuest(id)
      .then((g) => {
        if (!alive) return;
        setGuest(g);
        if (g) setMyGuest(g.id);
      })
      .catch(() => alive && setGuest(null));
    QRCode.toDataURL(appUrl(`/pass/${id}`), { margin: 0, width: 220, color: { dark: "#10333d" } }).then(
      (u) => alive && setQr(u),
    );
    return () => {
      alive = false;
    };
  }, [id]);

  const makePng = useCallback(async (): Promise<Png | null> => {
    if (!exportRef.current || !guest) return null;
    const opts = { pixelRatio: 2, cacheBust: true, backgroundColor: "#073f4e" };
    // Safari sometimes misses images/fonts on the first pass, so render twice
    await toBlob(exportRef.current, opts).catch(() => null);
    const blob = await toBlob(exportRef.current, opts);
    if (!blob) return null;
    const name = `VNA2027-BoardingPass-${stripDiacritics(guest.fullName).replace(/\s+/g, "-")}.png`;
    return { blob, url: URL.createObjectURL(blob), file: new File([blob], name, { type: "image/png" }) };
  }, [guest]);

  // Prepare the image in advance: iOS only allows the share sheet straight after a tap
  useEffect(() => {
    if (!guest || !qr) return;
    let alive = true;
    const t = setTimeout(async () => {
      await (document as Document & { fonts?: FontFaceSet }).fonts?.ready;
      const p = await makePng().catch(() => null);
      if (alive && p) setPng(p);
    }, 600);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [guest, qr, makePng]);

  async function save() {
    let p = png;
    if (!p) {
      setBusy(true);
      p = await makePng().catch(() => null);
      setBusy(false);
      if (!p) return alert("Could not create the image. Please take a screenshot of your pass instead.");
      setPng(p);
    }
    if (!isMobile()) {
      const a = document.createElement("a");
      a.href = p.url;
      a.download = p.file.name;
      a.click();
      return;
    }
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
    if (nav.canShare?.({ files: [p.file] })) {
      try {
        await navigator.share({ files: [p.file] });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    setPreview(true); // fallback: press-and-hold the image to save it
  }

  if (guest === undefined)
    return (
      <main className="min-h-dvh bg-vna grid place-items-center text-white/80">
        <div className="animate-pulse">Loading your pass…</div>
      </main>
    );

  if (guest === null)
    return (
      <main className="min-h-dvh bg-vna text-white px-safe">
        <TopLogo />
        <div className="text-center mt-16">
          <p className="text-lg">Boarding pass not found.</p>
          <Link href="/checkin?new=1" className="inline-block mt-6 rounded-2xl gold-band px-6 py-3.5 font-semibold">
            Check in
          </Link>
        </div>
      </main>
    );

  const saveLabel = busy ? "Preparing…" : ios ? "Save to Photos" : "Save boarding pass";

  return (
    <main className="min-h-dvh bg-vna text-white px-safe pb-[calc(env(safe-area-inset-bottom)+104px)] md:pb-14">
      <DemoBadge />
      <TopLogo />

      <div className="mx-auto max-w-5xl">
        <div className="text-center mt-4 animate-float-up">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-jade/90 px-3 py-1 text-[12px] font-semibold">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3.5}>
              <path d="M5 13l4 4L19 7" />
            </svg>
            {search.get("again") === "1" ? "Already checked in — here is your pass" : "Checked in"}
          </div>
          <h1 className="mt-3 text-[24px] sm:text-3xl font-semibold leading-tight">{GREETING.title}</h1>
          <p className="text-white/70 text-[14px] mt-1">
            {EVENT.from} ✈ {EVENT.to}
          </p>
        </div>

        {/* phones: portrait pass · larger screens: landscape pass like the original */}
        <div className="mt-5 md:hidden animate-float-up" style={{ animationDelay: ".1s" }}>
          <BoardingPassPortrait guest={guest} qr={qr} />
        </div>
        <div className="mt-8 hidden md:block animate-float-up" style={{ animationDelay: ".1s" }}>
          <ScaledBox width={960} height={384}>
            <BoardingPassLandscape guest={guest} qr={qr} />
          </ScaledBox>
        </div>

        <section
          className="mx-auto max-w-[420px] md:max-w-[560px] mt-5 rounded-[24px] bg-white/10 backdrop-blur-sm border border-white/15 p-5 animate-float-up"
          style={{ animationDelay: ".2s" }}
        >
          <div className="flex items-center gap-2 text-gold-light">
            <img src="/brand/lotus-gold.png" alt="" className="h-5 w-auto" />
            <span className="text-[11px] font-semibold tracking-[.3em]">VIETNAM AIRLINES</span>
          </div>
          <p className="mt-3 text-[16px] leading-relaxed">{GREETING.body}</p>
          <div className="mt-4 flex gap-3 rounded-2xl bg-white text-teal-dark p-4">
            <div className="h-8 w-8 shrink-0 rounded-full bg-jade grid place-items-center text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={3}>
                <path d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div className="text-[15px] leading-snug font-semibold">{GREETING.registered}</div>
          </div>
        </section>

        {/* desktop / tablet buttons */}
        <div className="mt-6 hidden md:flex items-center justify-center gap-4">
          <button onClick={save} disabled={busy} className="rounded-2xl gold-band px-7 py-3.5 font-semibold shadow-lg disabled:opacity-60">
            {saveLabel}
          </button>
          <Link href="/checkin?new=1" className="text-sm text-white/70 underline underline-offset-4 py-2">
            Check in another guest
          </Link>
        </div>
        <div className="md:hidden mt-5 text-center">
          <Link href="/checkin?new=1" className="inline-block px-4 py-3 text-[15px] text-white/75 underline underline-offset-4">
            Check in another guest
          </Link>
        </div>
        <p className="text-center text-white/40 text-xs mt-3 md:mt-6">
          {EVENT.name} · {EVENT.dateLong}
        </p>
      </div>

      {/* phone: sticky action bar above the home indicator */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-40 px-safe pb-safe pt-6 bg-gradient-to-t from-[#053f4e] via-[#053f4e]/90 to-transparent">
        <button
          onClick={save}
          disabled={busy}
          className="mx-auto flex w-full max-w-[420px] min-h-[56px] items-center justify-center gap-2 rounded-2xl gold-band text-[18px] font-semibold shadow-[0_10px_30px_-10px_rgba(0,0,0,.6)] active:scale-[.99] disabled:opacity-60 relative overflow-hidden shine"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2}>
            <path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {saveLabel}
        </button>
      </div>

      {/* fallback: press and hold the image to save it to Photos */}
      {preview && png && (
        <div className="fixed inset-0 z-50 bg-black/85 flex flex-col animate-fade-in px-safe pt-safe pb-safe" onClick={() => setPreview(false)}>
          <div className="flex justify-end">
            <button className="mt-2 rounded-full bg-white/15 px-4 py-2 text-[15px] font-semibold">Done</button>
          </div>
          <div className="flex-1 grid place-items-center">
            <img src={png.url} alt="Boarding pass" className="w-full max-w-[560px] rounded-xl" onClick={(e) => e.stopPropagation()} />
          </div>
          <p className="text-center text-[15px] text-white/85 mb-2">
            Press and hold the image, then tap <b>{ios ? "Save to Photos" : "Download image"}</b>.
          </p>
        </div>
      )}

      {/* hidden landscape pass used for the PNG export */}
      <div aria-hidden style={{ position: "fixed", left: -20000, top: 0, pointerEvents: "none" }}>
        <div ref={exportRef} style={{ padding: 28, background: "#073f4e" }}>
          <BoardingPassLandscape guest={guest} qr={qr} />
        </div>
      </div>
    </main>
  );
}
