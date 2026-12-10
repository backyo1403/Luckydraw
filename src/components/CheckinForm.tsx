"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getBackend } from "@/lib/data";
import { EVENT } from "@/lib/config";
import { getMyGuest, setMyGuest } from "@/lib/myGuest";
import type { Title } from "@/lib/names";
import { DemoBadge } from "./Brand";
import { AvatarBuilder } from "./AvatarBuilder";
import { defaultAvatar, type Avatar } from "@/lib/avatar";

/** Check-in form, designed phone-first (iPhone SE up to Pro Max). */
export default function CheckinForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [title, setTitle] = useState<Title | null>(null);
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [avatar, setAvatar] = useState<Avatar | null>(null);
  const [avatarTitle, setAvatarTitle] = useState<Title | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const companyRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mine = getMyGuest();
    if (mine && params.get("new") !== "1") {
      router.replace(`/pass/${mine}`);
      return;
    }
    setReady(true);
  }, [params, router]);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  // Step 1 → validate details, then go to the avatar builder
  function next(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!title) return setError("Please choose Mr or Ms.");
    if (fullName.trim().length < 2) {
      nameRef.current?.focus();
      return setError("Please enter your full name.");
    }
    if (company.trim().length < 2) {
      companyRef.current?.focus();
      return setError("Please enter your company.");
    }
    (document.activeElement as HTMLElement | null)?.blur(); // close the iOS keyboard
    if (!avatar || avatarTitle !== title) {
      setAvatar(defaultAvatar(title));
      setAvatarTitle(title);
    }
    setStep(2);
    window.scrollTo({ top: 0 });
  }

  // Step 2 → check in with the avatar
  async function submit() {
    if (!title || !avatar) return;
    setError("");
    setBusy(true);
    try {
      const { id, existed } = await getBackend().checkIn({ title, fullName, company, avatar });
      setMyGuest(id);
      router.push(`/pass/${id}${existed ? "?again=1" : ""}`);
    } catch (err) {
      console.error(err);
      setError("Check-in failed. Please try again or ask the event team for help.");
      setBusy(false);
    }
  }

  if (!ready) return <main className="min-h-dvh bg-vna" />;

  const inputCls =
    "mt-1.5 w-full h-[52px] rounded-2xl border border-slate-200 bg-slate-50 px-4 text-[17px] text-[#10333d] placeholder:text-slate-400 outline-none transition focus:border-teal focus:bg-white focus:ring-4 focus:ring-teal/10 scroll-mt-24";

  return (
    <main className="min-h-dvh bg-vna text-white flex flex-col px-safe pb-safe">
      <DemoBadge />
      <header className="pt-safe flex justify-center">
        <img src="/brand/logo-white-full.png" alt="Vietnam Airlines" className="mt-4 h-8 w-auto [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:h-7" />
      </header>

      {step === 1 && (
      <div className="mx-auto w-full max-w-md flex-1 flex flex-col">
        <div className="text-center mt-6 [@media(max-height:700px)]:mt-3 animate-float-up">
          <div className="text-gold-light tracking-[.3em] text-[11px] font-semibold">
            FLIGHT {EVENT.flight} · {EVENT.dateLong}
          </div>
          <h1 className="mt-1.5 text-[30px] leading-tight font-semibold [@media(max-height:700px)]:text-[26px]">Welcome aboard</h1>
          <p className="text-white/75 text-[15px] mt-0.5">Year End Party · {EVENT.gate}</p>
        </div>

        <form
          onSubmit={next}
          noValidate
          className="mt-6 [@media(max-height:700px)]:mt-4 rounded-[28px] bg-white text-[#10333d] p-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,.6)] animate-float-up"
          style={{ animationDelay: ".1s" }}
        >
          <div className="flex items-center gap-2">
            <img src="/brand/lotus-gold.png" alt="" className="h-5 w-auto" />
            <div className="text-[17px] font-semibold text-teal-dark">Check-in</div>
            <div className="ml-auto text-[11px] font-semibold tracking-[.2em] text-slate-400">STEP 1 OF 2</div>
          </div>

          <fieldset className="mt-4">
            <legend className="text-[13px] font-medium text-slate-500 mb-1.5">Title</legend>
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1" role="radiogroup">
              {(["Mr", "Ms"] as Title[]).map((t) => (
                <button
                  type="button"
                  role="radio"
                  aria-checked={title === t}
                  key={t}
                  onClick={() => {
                    setTitle(t);
                    if (!fullName) setTimeout(() => nameRef.current?.focus(), 50);
                  }}
                  className={`h-12 rounded-xl text-[18px] font-semibold transition active:scale-[.98] ${
                    title === t ? "bg-teal text-white shadow-md" : "text-slate-500"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block mt-4">
            <span className="text-[13px] font-medium text-slate-500">Full name</span>
            <input
              ref={nameRef}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Nguyen Van An"
              name="name"
              autoComplete="name"
              autoCapitalize="words"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  companyRef.current?.focus();
                }
              }}
              maxLength={60}
              className={inputCls}
            />
          </label>

          <label className="block mt-3.5">
            <span className="text-[13px] font-medium text-slate-500">Company</span>
            <input
              ref={companyRef}
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g. ABC Company"
              name="organization"
              autoComplete="organization"
              autoCapitalize="words"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              maxLength={80}
              className={inputCls}
            />
          </label>

          <div ref={errorRef} aria-live="polite">
            {error && <div className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-[15px] text-red-700">{error}</div>}
          </div>

          <button
            disabled={busy}
            className="mt-5 w-full min-h-[56px] rounded-2xl gold-band text-white text-[18px] font-semibold tracking-wide shadow-lg active:scale-[.99] disabled:opacity-60 relative overflow-hidden shine"
          >
            Next: create your avatar →
          </button>
          <p className="mt-3 text-center text-[12px] text-slate-400">Your details are only used for tonight&apos;s event.</p>
        </form>
        <div className="flex-1 min-h-6" />
      </div>
      )}
      {step === 2 && avatar && title && (
        <div className="mx-auto w-full max-w-md flex-1 flex flex-col pb-[calc(env(safe-area-inset-bottom)+92px)]">
          <div className="mt-4 flex items-center gap-3">
            <button type="button" onClick={() => setStep(1)} aria-label="Back" className="h-10 w-10 -ml-1 grid place-items-center rounded-full bg-white/10 active:bg-white/20">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div className="min-w-0">
              <div className="text-[11px] tracking-[.25em] text-gold-light font-semibold">STEP 2 OF 2</div>
              <h1 className="text-[22px] font-semibold leading-tight truncate">Create your avatar</h1>
            </div>
          </div>
          <p className="mt-1.5 text-[14px] text-white/70">This is you in the cabin tonight. Choose your look and your mood!</p>
          <div className="mt-3">
            <AvatarBuilder title={title} avatar={avatar} onChange={setAvatar} />
          </div>
          <div ref={errorRef} aria-live="polite">
            {error && <div className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-[15px] text-red-700">{error}</div>}
          </div>
          <div className="fixed inset-x-0 bottom-0 z-40 px-safe pb-safe pt-6 bg-gradient-to-t from-[#053f4e] via-[#053f4e]/90 to-transparent">
            <button
              type="button"
              onClick={submit}
              disabled={busy}
              className="mx-auto flex w-full max-w-md min-h-[56px] items-center justify-center rounded-2xl gold-band text-[18px] font-semibold shadow-[0_10px_30px_-10px_rgba(0,0,0,.6)] active:scale-[.99] disabled:opacity-60 relative overflow-hidden shine"
            >
              {busy ? "Checking in…" : "Check in ✈"}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
