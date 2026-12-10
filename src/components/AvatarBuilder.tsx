"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  FACES,
  HAIR_COLORS,
  BEARDS,
  HAIR_STYLES,
  HATS,
  hairSwatch,
  NATURAL_HAIR,
  OUTFIT_COLORS,
  OUTFITS,
  SHOE_COLORS,
  SHOES,
  SKIN_TONES,
  randomAvatar,
  type Avatar,
} from "@/lib/avatar";
import type { Title } from "@/lib/names";

const AvatarPreview = dynamic(() => import("./AvatarPreview"), {
  ssr: false,
  loading: () => <div className="h-full w-full grid place-items-center text-white/60 text-sm animate-pulse">Loading your seat…</div>,
});

type Tab = "face" | "hair" | "skin" | "outfit" | "shoes" | "hat";
const TABS: [Tab, string][] = [
  ["face", "Face"],
  ["hair", "Hair"],
  ["skin", "Skin"],
  ["outfit", "Outfit"],
  ["shoes", "Shoes"],
  ["hat", "Hat"],
];

/** Step 2 of check-in: build the 3D avatar that will sit in the cabin. */
export function AvatarBuilder({ title, avatar, onChange }: { title: Title; avatar: Avatar; onChange: (a: Avatar) => void }) {
  const [tab, setTab] = useState<Tab>("face");
  const set = (patch: Partial<Avatar>) => onChange({ ...avatar, ...patch });

  return (
    <div className="flex flex-col">
      {/* 3D preview */}
      <div className="relative h-[34dvh] min-h-[220px] max-h-[340px] rounded-[28px] overflow-hidden bg-[radial-gradient(120%_90%_at_50%_10%,#1d7f97_0%,#0a5267_55%,#063b4a_100%)] border border-white/10">
        <AvatarPreview title={title} avatar={avatar} />
        <button
          type="button"
          onClick={() => onChange(randomAvatar(title))}
          className="absolute right-3 top-3 rounded-full bg-white/15 backdrop-blur px-3.5 h-10 text-[14px] font-semibold active:scale-95"
        >
          🎲 Surprise me
        </button>
        <div className="pointer-events-none absolute left-3 bottom-2.5 text-[11px] text-white/60">Drag to turn</div>
      </div>

      {/* category tabs */}
      <div className="mt-3 grid grid-cols-6 gap-1 rounded-2xl bg-black/20 p-1" role="tablist">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`h-10 rounded-xl text-[13px] font-semibold transition ${tab === k ? "bg-white text-teal-dark shadow" : "text-white/75"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* options */}
      <div className="mt-3 rounded-[24px] bg-white text-[#10333d] p-4 min-h-[188px]">
        {tab === "face" && (
          <div className="grid grid-cols-5 gap-2">
            {FACES.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => set({ face: f.id })}
                className={`flex flex-col items-center justify-center rounded-2xl py-2 transition active:scale-95 ${
                  avatar.face === f.id ? "bg-teal/10 ring-2 ring-teal" : "bg-slate-50"
                }`}
              >
                <span className="text-[28px] leading-none">{f.emoji}</span>
                <span className="mt-1 text-[10.5px] leading-tight text-slate-600 text-center">{f.label}</span>
              </button>
            ))}
          </div>
        )}

        {tab === "hair" && (
          <>
            <Label>Style</Label>
            <Chips options={HAIR_STYLES} value={avatar.hair} onPick={(v) => set({ hair: v })} />
            <Label className="mt-4">Colour</Label>
            <Swatches colors={HAIR_COLORS.slice(0, NATURAL_HAIR)} value={avatar.hairColor} onPick={(i) => set({ hairColor: i })} />
            <Label className="mt-3">Special colours ✨</Label>
            <Swatches
              colors={HAIR_COLORS.slice(NATURAL_HAIR)}
              value={avatar.hairColor - NATURAL_HAIR}
              onPick={(i) => set({ hairColor: i + NATURAL_HAIR })}
              css={hairSwatch}
            />
            <Label className="mt-4">Beard & moustache</Label>
            <Chips options={BEARDS} value={avatar.beard} onPick={(v) => set({ beard: v })} />
          </>
        )}

        {tab === "skin" && (
          <>
            <Label>Skin tone</Label>
            <Swatches colors={SKIN_TONES} value={avatar.skin} onPick={(i) => set({ skin: i })} big />
          </>
        )}

        {tab === "outfit" && (
          <>
            <Label>Style</Label>
            <Chips options={OUTFITS} value={avatar.outfit} onPick={(v) => set({ outfit: v })} />
            <Label className="mt-4">Colour</Label>
            <Swatches colors={OUTFIT_COLORS} value={avatar.color} onPick={(i) => set({ color: i })} />
          </>
        )}

        {tab === "hat" && (
          <>
            <Label>Hat</Label>
            <Chips options={HATS} value={avatar.hat} onPick={(v) => set({ hat: v })} />
            <p className="mt-3 text-[12.5px] text-slate-500">Nón lá is the Vietnamese conical hat 🇻🇳</p>
          </>
        )}

        {tab === "shoes" && (
          <>
            <Label>Shoes</Label>
            <Chips options={SHOES} value={avatar.shoes} onPick={(v) => set({ shoes: v })} />
            <Label className="mt-4">Colour</Label>
            <Swatches colors={SHOE_COLORS} value={avatar.shoeColor} onPick={(i) => set({ shoeColor: i })} />
          </>
        )}
      </div>
    </div>
  );
}

function Label({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`text-[13px] font-medium text-slate-500 mb-2 ${className}`}>{children}</div>;
}

function Chips<T extends string>({ options, value, onPick }: { options: readonly { id: T; label: string }[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onPick(o.id)}
          className={`h-11 rounded-full px-4 text-[15px] font-medium transition active:scale-95 ${
            value === o.id ? "bg-teal text-white shadow" : "bg-slate-100 text-slate-700"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Swatches({
  colors,
  value,
  onPick,
  big,
  css = (c: string) => c,
}: {
  colors: string[];
  value: number;
  onPick: (i: number) => void;
  big?: boolean;
  css?: (c: string) => string;
}) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {colors.map((c, i) => (
        <button
          key={c}
          type="button"
          aria-label={`Colour ${i + 1}`}
          onClick={() => onPick(i)}
          className={`${big ? "h-12 w-12" : "h-10 w-10"} rounded-full border border-black/10 transition active:scale-90 ${
            value === i ? "ring-[3px] ring-teal ring-offset-2" : ""
          }`}
          style={{ background: css(c) }}
        />
      ))}
    </div>
  );
}
