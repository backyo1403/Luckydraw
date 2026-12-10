"use client";

import { forwardRef } from "react";
import { EVENT } from "@/lib/config";
import { pad3, passName, seatOf } from "@/lib/names";
import type { Guest } from "@/lib/data/types";

type Props = { guest: Guest; qr: string };

function Field({
  label,
  value,
  big,
  className = "",
  valueClass = "",
}: {
  label: string;
  value: string;
  big?: boolean;
  className?: string;
  valueClass?: string;
}) {
  return (
    <div className={className}>
      <div className="field-label">{label}</div>
      <div className={`field-value ${big ? "text-[30px] leading-none mt-1" : "text-[15px] mt-0.5"} ${valueClass}`}>{value}</div>
    </div>
  );
}

function Stamp({ className = "" }: { className?: string }) {
  return (
    <div
      className={`pointer-events-none select-none border-2 border-[#3c55a5]/70 text-[#3c55a5]/75 rounded-sm px-2 py-1 font-bold tracking-[.18em] text-[11px] leading-tight text-center ${className}`}
    >
      WELCOME
      <br />
      ABOARD
    </div>
  );
}

/** Landscape pass, modelled on the Vietnam Airlines Business Class boarding pass. Design size: 960 × 384 */
export const BoardingPassLandscape = forwardRef<HTMLDivElement, Props>(function BoardingPassLandscape({ guest, qr }, ref) {
  const seat = seatOf(guest);
  const name = passName(guest.fullName, guest.title);
  return (
    <div
      ref={ref}
      className="relative flex overflow-hidden rounded-[14px] shadow-[0_20px_60px_-20px_rgba(0,0,0,.45)] ticket-paper"
      style={{ width: 960, height: 384 }}
    >
      {/* ---- Main section ---- */}
      <div className="relative flex flex-col" style={{ width: 690 }}>
        <div className="gold-band flex items-center justify-between px-6" style={{ height: 66 }}>
          <img src="/brand/wordmark-mono-white.png" alt="Vietnam Airlines" className="h-[26px] w-auto" />
          <div className="text-white text-[34px] font-medium tracking-tight drop-shadow-sm">{EVENT.travelClass}</div>
          <div className="text-right text-white/95 leading-tight">
            <div className="text-[11px] font-semibold tracking-[.2em]">SKY</div>
            <div className="text-[11px] font-semibold tracking-[.2em]">PRIORITY</div>
          </div>
        </div>

        <div className="relative flex-1 px-6 pt-4 pb-2">
          <Stamp className="absolute left-[-18px] top-[150px] -rotate-90 scale-90" />
          <div className="grid grid-cols-[1.3fr_.8fr_.8fr] gap-x-6 gap-y-3 pl-9">
            <Field label="Carrier" value={EVENT.carrier} />
            <Field label="Flight" value={EVENT.flight} />
            <Field label="Date" value={EVENT.dateLabel} />

            <Field
              label="Passenger name"
              value={name}
              className="col-span-3"
              valueClass="text-[24px] leading-tight tracking-[.04em]"
            />

            <Field label="From" value={EVENT.from} />
            <Field label="Gate" value={EVENT.gate} className="col-span-2" valueClass="text-[18px]" />

            <Field label="To" value={EVENT.to} valueClass="text-[17px]" />
            <Field label="Seat" value={seat.label} big />
            <div className="flex gap-6">
              <Field label="Seq No." value={pad3(guest.seqNo)} big />
            </div>
          </div>

          <div className="mt-3 pl-9 flex items-end justify-between gap-6">
            <Field
              label="Company"
              value={guest.company}
              className="min-w-0 flex-1"
              valueClass="truncate text-[15px]"
            />
            <div className="shrink-0 border border-[#b8913a] rounded px-3 py-1.5 text-[10px] leading-snug text-[#7a5d1c] text-center w-[270px]">
              <div className="font-semibold whitespace-nowrap">Season's Greetings · Happy New Year 2027</div>
              <div className="italic text-[#8a6d2c]">Have a wonderful evening on board!</div>
            </div>
          </div>
        </div>

        <div className="gold-band flex items-center justify-center relative" style={{ height: 30 }}>
          <img src="/brand/lotus-white.png" alt="" className="absolute left-5 h-[16px] w-auto opacity-90" />
          <span className="text-white text-[12px] font-semibold tracking-[.12em]">BOARDING PASS</span>
        </div>
      </div>

      {/* ---- Tear line ---- */}
      <div className="relative w-[14px] flex justify-center">
        <div className="h-full w-[2px] perforation" />
      </div>

      {/* ---- Stub ---- */}
      <div className="relative flex flex-col flex-1">
        <div className="gold-band flex items-center justify-end px-4" style={{ height: 66 }}>
          <img src="/brand/wordmark-mono-white.png" alt="" className="h-[18px] w-auto" />
        </div>
        <div className="flex-1 px-4 pt-3 grid grid-cols-2 gap-x-3 gap-y-2 content-start">
          <Field label="From" value={EVENT.from} className="col-span-2" valueClass="text-[13px]" />
          <Field label="To" value={EVENT.to} className="col-span-2" valueClass="text-[13px]" />
          <Field label="Passenger name" value={name} className="col-span-2" valueClass="text-[12px] leading-tight" />
          <Field label="Flight" value={EVENT.flight} valueClass="text-[13px]" />
          <Field label="Date" value={EVENT.dateLabel} valueClass="text-[13px]" />
          <Field label="Seat" value={seat.label} valueClass="text-[20px]" />
          <Field label="Seq No." value={pad3(guest.seqNo)} valueClass="text-[20px]" />
        </div>
        <div className="px-4 pb-2 flex items-end justify-between">
          <div>
            <div className="field-label">Remark</div>
            <div className="field-value text-[12px]">{EVENT.zone}</div>
          </div>
          {qr && <img src={qr} alt="" className="h-[58px] w-[58px] rounded-sm bg-white p-0.5" />}
        </div>
        <div className="gold-band" style={{ height: 30 }} />
      </div>

      {/* round notches at both ends of the tear line */}
      <div className="absolute rounded-full bg-[#073f4e]" style={{ left: 690 + 7 - 11, top: -11, width: 22, height: 22 }} />
      <div className="absolute rounded-full bg-[#073f4e]" style={{ left: 690 + 7 - 11, bottom: -11, width: 22, height: 22 }} />
    </div>
  );
});

/** Portrait pass for phone screens */
export function BoardingPassPortrait({ guest, qr }: Props) {
  const seat = seatOf(guest);
  const name = passName(guest.fullName, guest.title);
  return (
    <div className="pass-portrait relative w-full max-w-[420px] mx-auto rounded-[20px] overflow-hidden ticket-paper shadow-[0_24px_60px_-20px_rgba(0,0,0,.55)]">
      <div className="gold-band px-5 pt-4 pb-3 relative overflow-hidden shine">
        <div className="flex items-center justify-between">
          <img src="/brand/wordmark-mono-white.png" alt="Vietnam Airlines" className="h-[20px] w-auto" />
          <div className="text-right text-white/95 text-[9px] font-semibold tracking-[.2em] leading-tight">
            SKY
            <br />
            PRIORITY
          </div>
        </div>
        <div className="text-white text-[30px] font-medium tracking-tight mt-1">{EVENT.travelClass}</div>
      </div>

      <div className="px-5 pt-4 pb-4 relative">
        <Field label="Passenger name" value={name} valueClass="text-[clamp(18px,5.6vw,22px)] leading-tight tracking-[.03em] break-words" />

        <div className="mt-4 flex items-center gap-3">
          <div className="min-w-0">
            <div className="field-label">From</div>
            <div className="text-[clamp(22px,7vw,28px)] font-bold text-teal-dark leading-none mt-1">{EVENT.from}</div>
          </div>
          <div className="flex-1 flex items-center gap-1 text-gold min-w-6">
            <div className="h-px flex-1 border-t border-dashed border-gold" />
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-gold shrink-0" aria-hidden>
              <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" transform="rotate(90 12 12)" />
            </svg>
            <div className="h-px flex-1 border-t border-dashed border-gold" />
          </div>
          <div className="text-right min-w-0">
            <div className="field-label">To</div>
            <div className="text-[13px] font-bold text-teal-dark leading-tight mt-1">
              HAPPY NEW YEAR
              <br />
              <span className="text-[22px]">2027</span>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <Field label="Flight" value={EVENT.flight} />
          <Field label="Date" value={EVENT.dateLabel} />
          <Field label="Zone" value="1" />
        </div>
        <div className="mt-3">
          <Field label="Gate" value={EVENT.gate} />
        </div>
        <div className="mt-3">
          <Field label="Company" value={guest.company} valueClass="text-[15px] break-words" />
        </div>
      </div>

      {/* horizontal tear line */}
      <div className="relative h-[22px] flex items-center">
        <div className="absolute -left-[11px] h-[22px] w-[22px] rounded-full bg-[#073f4e]" />
        <div className="mx-4 w-full h-[2px] perforation" />
        <div className="absolute -right-[11px] h-[22px] w-[22px] rounded-full bg-[#073f4e]" />
      </div>

      <div className="px-5 pt-2 pb-4 flex items-center justify-between gap-4">
        <div className="flex gap-6">
          <div>
            <div className="field-label">Seat</div>
            <div className="text-[34px] font-bold text-[#1b1b1b] leading-none mt-1">{seat.label}</div>
          </div>
          <div>
            <div className="field-label">Seq No.</div>
            <div className="text-[34px] font-bold text-[#1b1b1b] leading-none mt-1">{pad3(guest.seqNo)}</div>
          </div>
        </div>
        {qr && <img src={qr} alt="" className="h-[76px] w-[76px] rounded bg-white p-1 border border-black/10" />}
      </div>

      <div className="gold-band h-[30px] flex items-center justify-center">
        <span className="text-white text-[11px] font-semibold tracking-[.12em]">BOARDING PASS</span>
      </div>
    </div>
  );
}
