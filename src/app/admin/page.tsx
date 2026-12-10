"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdminGate } from "@/components/AdminGate";
import { DemoBadge } from "@/components/Brand";
import { Sheet, useAsk, type AskOptions } from "@/components/Sheet";
import { getBackend, isEligible, type Control, type Draw, type Guest, type PrizeState, type ScreenView } from "@/lib/data";
import { PRESENTER, PRIZES } from "@/lib/config";
import { useLive } from "@/lib/useLive";
import { appHref } from "@/lib/urls";
import { pad3, seatOf, stripDiacritics } from "@/lib/names";

type Filter = "all" | "eligible" | "removed" | "winners";
type Tab = "draw" | "guests" | "tools";

const prizeName = (id: string) => PRIZES.find((p) => p.id === id)?.name ?? id;
const fmtTime = (t: number) => (t ? new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "");

/* ================================================================== */
/*  Dashboard (phone-first; becomes a two-column layout on desktop)   */
/* ================================================================== */
function Dashboard({ email }: { email: string }) {
  const { guests, prizes, draws, control, loaded } = useLive(true);
  const [tab, setTab] = useState<Tab>("draw");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [menu, setMenu] = useState(false);
  const { ask, sheet } = useAsk();
  const backend = getBackend();
  const toastTimer = useRef<number>(0);

  const guestById = useMemo(() => new Map(guests.map((g) => [g.id, g])), [guests]);
  // Results are only shown to admins after they are revealed on the big screen
  const revealedByGuest = useMemo(() => {
    const m = new Map<string, Draw>();
    draws.filter((d) => d.status === "revealed").forEach((d) => m.set(d.guestId, d));
    return m;
  }, [draws]);
  const drawing = control.state === "drawing";

  // jump to the Draw tab whenever a draw starts or is revealed
  const lastState = useRef(control.state);
  useEffect(() => {
    if (control.state !== lastState.current && control.state !== "idle") setTab("draw");
    lastState.current = control.state;
  }, [control.state]);

  const counts = useMemo(() => {
    const active = guests.filter((g) => g.status === "active").length;
    const removed = guests.length - active;
    const eligible = guests.filter(isEligible).length;
    const prizesLeft = PRIZES.length - prizes.filter((p) => p.winnerGuestId).length;
    return { total: guests.length, active, removed, eligible, prizesLeft, winners: revealedByGuest.size };
  }, [guests, prizes, revealedByGuest]);

  const rows = useMemo(() => {
    const term = stripDiacritics(q.toLowerCase().trim());
    return guests.filter((g) => {
      if (filter === "eligible" && !(g.status === "active" && !g.noShow && !revealedByGuest.has(g.id))) return false;
      if (filter === "removed" && g.status !== "removed") return false;
      if (filter === "winners" && !revealedByGuest.has(g.id)) return false;
      if (!term) return true;
      return stripDiacritics(`${g.fullName} ${g.company} ${g.seqNo} ${seatOf(g).label}`.toLowerCase()).includes(term);
    });
  }, [guests, filter, q, revealedByGuest]);

  function showToast(text: string, error = false) {
    setToast({ text, error });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }

  async function run(fn: () => Promise<void>, ok?: string) {
    setBusy(true);
    try {
      await fn();
      if (ok) showToast(ok);
    } catch (e) {
      showToast((e as Error).message || "Something went wrong.", true);
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const header = ["No", "Seat", "Title", "Full name", "Company", "Check-in time", "Status", "Prize"];
    const lines = guests.map((g) => {
      const d = revealedByGuest.get(g.id);
      const status = g.status === "removed" ? "Removed" : g.noShow ? "Not present" : "Eligible";
      return [g.seqNo, seatOf(g).label, g.title, g.fullName, g.company, new Date(g.createdAt).toLocaleString("en-GB"), status, d ? prizeName(d.prizeId) : ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",");
    });
    const blob = new Blob(["﻿" + [header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `guest-list-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  async function toggleGuest(g: Guest) {
    if (g.status === "active") {
      const w = revealedByGuest.get(g.id);
      const ok = await ask({
        title: `Remove ${g.title}. ${g.fullName}?`,
        message: w
          ? `This guest has won "${prizeName(w.prizeId)}". Removing them does not cancel the prize — use "Cancel & redraw" in Draw history if needed.`
          : "They will not take part in the lucky draw and will not appear in the cabin. You can restore them at any time.",
        confirmLabel: "Remove guest",
        danger: true,
      });
      if (ok) run(() => backend.setGuestStatus(g.id, "removed"), `${g.fullName} removed`);
    } else run(() => backend.setGuestStatus(g.id, "active"), `${g.fullName} restored`);
  }

  const shared = { guests, prizes, draws, control, counts, guestById, busy, run, ask };

  return (
    <main className="min-h-dvh bg-[#f2efe8] text-[#10333d]">

      {/* ---------- header ---------- */}
      <header className="sticky top-0 z-30 bg-teal-dark text-white pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-7xl px-safe lg:px-5 h-14 flex items-center gap-3">
          <img src="/brand/lotus-gold.png" alt="" className="h-6 w-auto lg:hidden" />
          <img src="/brand/logo-white-full.png" alt="" className="h-7 w-auto hidden lg:block" />
          <div className="min-w-0">
            <div className="font-semibold leading-tight flex items-center gap-2">
              Lucky Draw Admin <DemoBadge inline />
            </div>
            <div className="text-[11px] text-white/60 truncate lg:hidden">{email}</div>
          </div>
          <div className="flex-1" />
          <div className="hidden lg:flex items-center gap-2">
            <a href={appHref("/screen")} target="_blank" className="rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20">
              Open presentation screen ↗
            </a>
            <a href={appHref("/qr")} target="_blank" className="rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20">
              QR code ↗
            </a>
            <span className="text-xs text-white/60 px-2">{email}</span>
            <button onClick={() => backend.logout()} className="text-sm text-white/80 hover:text-white">
              Sign out
            </button>
          </div>
          <button onClick={() => setMenu(true)} aria-label="Menu" className="lg:hidden -mr-2 h-11 w-11 grid place-items-center rounded-full active:bg-white/10">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="19" cy="12" r="2" />
            </svg>
          </button>
        </div>
      </header>

      {/* ---------- content ---------- */}
      <div className="mx-auto max-w-7xl px-safe lg:px-5 pt-4 lg:py-6 pb-[calc(env(safe-area-inset-bottom)+96px)] lg:pb-8 lg:grid lg:gap-6 lg:grid-cols-[400px_1fr] lg:items-start">
        <div className="space-y-4">
          <div className={tab === "draw" ? "block" : "hidden lg:block"}>
            <DrawPanel {...shared} />
          </div>
          <div className={tab === "tools" ? "block" : "hidden lg:block"}>
            <ToolsPanel {...shared} email={email} onExport={exportCsv} />
          </div>
        </div>
        <div className={tab === "guests" ? "block" : "hidden lg:block"}>
          <GuestPanel
            rows={rows}
            loaded={loaded}
            counts={counts}
            filter={filter}
            setFilter={setFilter}
            q={q}
            setQ={setQ}
            revealedByGuest={revealedByGuest}
            lock={drawing || busy}
            onToggle={toggleGuest}
            onExport={exportCsv}
          />
        </div>
      </div>

      {/* ---------- bottom tab bar (phone) ---------- */}
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/90 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-3 px-safe">
          <TabButton active={tab === "draw"} onClick={() => setTab("draw")} label="Draw" pulse={drawing}>
            <path d="M20 12v9H4v-9M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zm0 0h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z" />
          </TabButton>
          <TabButton active={tab === "guests"} onClick={() => setTab("guests")} label={`Guests · ${counts.total}`}>
            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
          </TabButton>
          <TabButton active={tab === "tools"} onClick={() => setTab("tools")} label="More">
            <path d="M12 15a3 3 0 100-6 3 3 0 000 6z M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </TabButton>
        </div>
      </nav>

      {/* ---------- toast ---------- */}
      {toast && (
        <div className="fixed inset-x-0 z-40 flex justify-center px-4 pointer-events-none bottom-[calc(env(safe-area-inset-bottom)+76px)] lg:bottom-6 animate-float-up">
          <div className={`max-w-md rounded-2xl px-4 py-3 text-[15px] shadow-lg ${toast.error ? "bg-red-600 text-white" : "bg-[#10333d] text-white"}`}>{toast.text}</div>
        </div>
      )}

      {/* ---------- action menu (phone) ---------- */}
      {menu && (
        <Sheet onClose={() => setMenu(false)}>
          <div className="text-center text-[13px] text-slate-500 pb-2">{email}</div>
          <div className="overflow-hidden rounded-2xl bg-white divide-y divide-slate-100">
            <MenuLink href={appHref("/screen")} label="Open presentation screen" />
            <MenuLink href={appHref("/qr")} label="Show QR code" />
            <button onClick={() => (setMenu(false), exportCsv())} className="w-full h-14 text-[17px] text-teal">
              Export guest list (CSV)
            </button>
            <button onClick={() => (setMenu(false), backend.logout())} className="w-full h-14 text-[17px] text-red-600">
              Sign out
            </button>
          </div>
          <button onClick={() => setMenu(false)} className="mt-2 w-full h-14 rounded-2xl bg-white text-[17px] font-semibold text-teal">
            Cancel
          </button>
        </Sheet>
      )}

      {sheet}
    </main>
  );
}

/* ================================================================== */
/*  Draw panel                                                        */
/* ================================================================== */
type Shared = {
  guests: Guest[];
  prizes: PrizeState[];
  draws: Draw[];
  control: Control;
  counts: { total: number; active: number; removed: number; eligible: number; prizesLeft: number; winners: number };
  guestById: Map<string, Guest>;
  busy: boolean;
  run: (fn: () => Promise<void>, ok?: string) => Promise<void>;
  ask: (o: AskOptions) => Promise<boolean>;
};

function DrawPanel({ prizes, draws, control, counts, guestById, busy, run, ask }: Shared) {
  const backend = getBackend();
  const drawing = control.state === "drawing";
  const revealed = control.state === "revealed";
  const current = control.drawId ? draws.find((d) => d.id === control.drawId) : undefined;
  const currentGuest = current ? guestById.get(current.guestId) : undefined;
  const canDraw = !busy && control.state === "idle" && counts.prizesLeft > 0 && counts.eligible > 0;
  const history = draws.filter((d) => d.status !== "pending").slice().reverse();
  // prizes in their fixed draw order; the winner of each is random
  const nextId = PRIZES.filter((p) => !prizes.find((x) => x.id === p.id)?.winnerGuestId).sort((a, b) => a.order - b.order)[0]?.id;
  const prizeRows = [...PRIZES]
    .sort((a, b) => a.order - b.order)
    .map((p) => {
      const st = prizes.find((x) => x.id === p.id);
      const d = st?.drawId ? draws.find((x) => x.id === st.drawId) : undefined;
      const status: "awarded" | "drawing" | "next" | "open" =
        d?.status === "revealed" ? "awarded" : d?.status === "pending" ? "drawing" : p.id === nextId ? "next" : "open";
      return { p, g: status === "awarded" && d ? guestById.get(d.guestId) : undefined, status };
    });

  const view = control.view ?? "plane";
  const VIEWS: [ScreenView, string, string][] = [
    ["plane", "✈️", "Plane"],
    ["cabin", "💺", "Cabin"],
    ["pilot", "👨‍✈️", "Pilot"],
  ];
  return (
    <section className="space-y-4">
      <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-teal-dark">Big screen camera</h2>
          <span className="text-[12px] text-slate-400">{control.state === "idle" ? "Live" : "After the draw"}</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup">
          {VIEWS.map(([id, icon, label]) => (
            <button
              key={id}
              role="radio"
              aria-checked={view === id}
              disabled={busy}
              onClick={() => run(() => backend.setView(id))}
              className={`flex flex-col items-center justify-center rounded-2xl min-h-[64px] text-[14px] font-semibold transition active:scale-[.97] disabled:opacity-50 ${
                view === id ? "bg-teal text-white shadow" : "bg-slate-100 text-slate-600"
              }`}
            >
              <span className="text-[22px] leading-none">{icon}</span>
              <span className="mt-1">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Checked in" value={counts.total} />
        <Stat label="Eligible" value={counts.eligible + (drawing ? 1 : 0)} accent />
        <Stat label="Removed" value={counts.removed} />
        <Stat label="Prizes left" value={`${counts.prizesLeft + (drawing ? 1 : 0)}/${PRIZES.length}`} />
      </div>

      <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-semibold text-teal-dark">Lucky draw</h2>
          <span
            className={`text-xs rounded-full px-2.5 py-1 font-medium ${
              drawing ? "bg-amber-100 text-amber-800" : revealed ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
            }`}
          >
            {drawing ? "Drawing on screen" : revealed ? "Revealed" : "Ready"}
          </span>
        </div>

        {control.state === "idle" && (
          <>
            <button
              disabled={!canDraw}
              onClick={() => run(() => backend.startDraw())}
              className="mt-4 w-full min-h-[76px] rounded-2xl gold-band text-[24px] font-bold tracking-wide text-white shadow-lg active:scale-[.985] transition disabled:opacity-40 relative overflow-hidden shine"
            >
              🎁 DRAW A PRIZE
            </button>
            <p className="mt-2.5 text-[13px] leading-snug text-slate-500">
              {counts.prizesLeft === 0
                ? "All prizes have been awarded."
                : counts.eligible === 0
                  ? "No eligible guests yet."
                  : "Each press awards the next prize in the list to a guest picked at random. The winner is only revealed on the big screen."}
            </p>
          </>
        )}

        {drawing && (
          <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-amber-900">
            <div className="text-[17px] font-semibold animate-pulse">
              {control.prizeId === PRESENTER.prizeId ? `✈️ ${PRESENTER.name} is on his way…` : "✈️ The flight attendant is on her way…"}
            </div>
            <p className="text-[14px] mt-1">The result will appear on the presentation screen.</p>
            <button
              onClick={async () => {
                if (current && (await ask({ title: "Reveal the result here?", message: "Use this only if the presentation screen is not running.", confirmLabel: "Reveal now" })))
                  run(() => backend.markRevealed(current.id));
              }}
              className="mt-3 min-h-11 text-[14px] font-medium underline text-amber-800"
            >
              Screen not running? Reveal the result here
            </button>
          </div>
        )}

        {revealed && current && (
          <div className="mt-4 rounded-2xl bg-emerald-50 p-4">
            <div className="text-xs text-emerald-700 font-semibold tracking-wide">RESULT</div>
            <div className="text-[19px] font-semibold text-teal-dark mt-1 leading-snug">{prizeName(current.prizeId)}</div>
            <div className="mt-1 text-[16px]">{currentGuest ? `${currentGuest.title}. ${currentGuest.fullName}` : "—"}</div>
            <div className="text-[14px] text-slate-500">
              {currentGuest?.company}
              {currentGuest ? ` · Seat ${seatOf(currentGuest).label}` : ""}
            </div>
            <button onClick={() => run(() => backend.backToIdle())} className="mt-4 w-full min-h-[52px] rounded-2xl bg-teal text-[17px] font-semibold text-white active:scale-[.99]">
              Continue → back to the plane
            </button>
          </div>
        )}

        <p className="mt-3 text-[12.5px] text-slate-500">Prizes are drawn in this order. Each winner is picked at random.</p>
        <ul className="mt-2 divide-y divide-slate-100">
          {prizeRows.map(({ p, g, status }) => {
            return (
              <li key={p.id} className={`py-3 flex items-center gap-3 ${status === "next" ? "bg-gold/5 -mx-2 px-2 rounded-xl" : ""}`}>
                <div className="h-8 w-8 shrink-0 rounded-full grid place-items-center bg-gold/15 text-gold-dark text-sm font-bold">{p.order}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-medium leading-snug">{p.name}</div>
                  <div className="text-[13px] text-slate-500 truncate">
                    {g ? `${g.title}. ${g.fullName} · ${g.company}` : status === "drawing" ? "Being drawn on the screen…" : "Not drawn yet"}
                  </div>
                </div>
                {status === "awarded" ? (
                  <span className="text-[10px] font-semibold rounded-md bg-emerald-100 text-emerald-700 px-1.5 py-0.5">AWARDED</span>
                ) : status === "drawing" ? (
                  <span className="text-[10px] font-semibold rounded-md bg-amber-100 text-amber-800 px-1.5 py-0.5">DRAWING</span>
                ) : status === "next" ? (
                  <span className="text-[10px] font-semibold rounded-md bg-gold text-white px-1.5 py-0.5">NEXT</span>
                ) : (
                  <span className="text-[10px] font-semibold rounded-md bg-slate-100 text-slate-500 px-1.5 py-0.5">OPEN</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {history.length > 0 && (
        <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm">
          <h3 className="text-[15px] font-semibold text-teal-dark">Draw history</h3>
          <div className="mt-2 space-y-2">
            {history.map((d) => {
              const g = guestById.get(d.guestId);
              return (
                <div key={d.id} className={`rounded-2xl p-3 ${d.status === "cancelled" ? "bg-slate-50 text-slate-400" : "bg-[#faf7ef]"}`}>
                  <div className="flex justify-between gap-2">
                    <span className={`text-[15px] font-medium ${d.status === "cancelled" ? "line-through" : ""}`}>{prizeName(d.prizeId)}</span>
                    <span className="text-xs text-slate-400 shrink-0">{fmtTime(d.createdAt)}</span>
                  </div>
                  <div className={`text-[13px] ${d.status === "cancelled" ? "line-through" : ""}`}>
                    {g ? `${g.title}. ${g.fullName} · ${g.company}` : "(guest deleted)"}
                  </div>
                  {d.status === "revealed" && control.state !== "drawing" && (
                    <button
                      onClick={async () => {
                        const ok = await ask({
                          title: "Cancel & redraw?",
                          message: `${g?.fullName ?? "This guest"} is not present. The prize goes back into the draw and this guest will not be drawn again.`,
                          confirmLabel: "Cancel prize",
                          danger: true,
                        });
                        if (ok) run(() => backend.cancelDraw(d.id), "Cancelled. Press DRAW A PRIZE to draw it again.");
                      }}
                      className="mt-1 min-h-10 text-[14px] font-medium text-red-600"
                    >
                      Cancel & redraw (not present)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/* ================================================================== */
/*  Tools panel                                                       */
/* ================================================================== */
function ToolsPanel({ control, busy, run, ask, email, onExport }: Shared & { email: string; onExport: () => void }) {
  const backend = getBackend();
  const drawing = control.state === "drawing";
  return (
    <section className="space-y-4">
      <div className="lg:hidden rounded-3xl bg-white shadow-sm overflow-hidden divide-y divide-slate-100">
        <a href={appHref("/screen")} target="_blank" className="flex items-center justify-between px-4 min-h-[52px] text-[16px]">
          Open presentation screen <span className="text-slate-400">↗</span>
        </a>
        <a href={appHref("/qr")} target="_blank" className="flex items-center justify-between px-4 min-h-[52px] text-[16px]">
          Show QR code <span className="text-slate-400">↗</span>
        </a>
        <button onClick={onExport} className="w-full flex items-center justify-between px-4 min-h-[52px] text-[16px]">
          Export guest list (CSV) <span className="text-slate-400">↓</span>
        </button>
      </div>

      <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border-2 border-red-100">
        <h3 className="text-[15px] font-semibold text-red-700">Reset everything</h3>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Deletes all checked-in guests and all awarded prizes, and restarts seat numbers at 001. Press the button twice to confirm.
        </p>
        <DoublePressButton disabled={busy || drawing} onConfirm={() => run(() => backend.deleteAllGuests(), "Everything has been reset")} />
      </div>

      <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm">
        <h3 className="text-[15px] font-semibold text-teal-dark">Test tools</h3>
        <p className="text-[13px] text-slate-500 mt-0.5">Remember to clear test data before the event starts.</p>
        <div className="mt-3 space-y-2.5">
          <button
            disabled={busy}
            onClick={async () => {
              if (await ask({ title: "Create 70 sample guests?", message: "They are marked (TEST) in the company name. Use this for a rehearsal only.", confirmLabel: "Create guests" }))
                run(() => backend.seedFakeGuests(70), "70 sample guests created");
            }}
            className="w-full min-h-[50px] rounded-2xl border border-slate-200 text-[16px] active:bg-slate-50 disabled:opacity-40"
          >
            Create 70 sample guests (TEST)
          </button>
          <button
            disabled={busy || drawing}
            onClick={async () => {
              if (await ask({ title: "Reset all draw results?", message: `All ${PRIZES.length} prizes go back into the draw. This cannot be undone.`, confirmLabel: "Reset results", danger: true }))
                run(() => backend.resetDraws(), "Draw results have been reset");
            }}
            className="w-full min-h-[50px] rounded-2xl border border-red-200 text-[16px] text-red-700 active:bg-red-50 disabled:opacity-40"
          >
            Reset all draw results
          </button>

        </div>
      </div>

      <div className="lg:hidden rounded-3xl bg-white shadow-sm overflow-hidden">
        <div className="px-4 pt-3 text-[13px] text-slate-500">Signed in as {email}</div>
        <button onClick={() => backend.logout()} className="w-full min-h-[52px] text-[16px] font-medium text-red-600">
          Sign out
        </button>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  Guest list: cards on phones, table on larger screens              */
/* ================================================================== */
function GuestPanel({
  rows,
  loaded,
  counts,
  filter,
  setFilter,
  q,
  setQ,
  revealedByGuest,
  lock,
  onToggle,
  onExport,
}: {
  rows: Guest[];
  loaded: boolean;
  counts: Shared["counts"];
  filter: Filter;
  setFilter: (f: Filter) => void;
  q: string;
  setQ: (s: string) => void;
  revealedByGuest: Map<string, Draw>;
  lock: boolean;
  onToggle: (g: Guest) => void;
  onExport: () => void;
}) {
  const filters: [Filter, string][] = [
    ["all", `All ${counts.total}`],
    ["eligible", "Eligible"],
    ["removed", `Removed ${counts.removed}`],
    ["winners", `Winners ${counts.winners}`],
  ];
  return (
    <section className="lg:rounded-3xl lg:bg-white lg:shadow-sm lg:overflow-hidden">
      {/* search + filters (sticky under the header on phones) */}
      <div className="sticky top-[calc(env(safe-area-inset-top)+56px)] lg:static z-20 -mx-[max(env(safe-area-inset-left),16px)] px-[max(env(safe-area-inset-left),16px)] lg:mx-0 lg:px-4 pt-1 pb-3 lg:py-4 bg-[#f2efe8] lg:bg-white lg:border-b lg:border-slate-100">
        <div className="flex items-center gap-3">
          <h2 className="hidden lg:block font-semibold text-teal-dark mr-1">Guest list</h2>
          <div className="relative flex-1">
            <svg viewBox="0 0 24 24" className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" strokeLinecap="round" />
            </svg>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              type="search"
              enterKeyHint="search"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Search name, company, seat…"
              className="w-full h-11 rounded-xl bg-white lg:bg-slate-50 border border-slate-200 pl-10 pr-3 text-[16px] outline-none focus:border-teal"
            />
          </div>
          <button onClick={onExport} className="hidden lg:block h-11 rounded-xl border border-slate-200 px-3 text-sm hover:bg-slate-50">
            Export CSV
          </button>
        </div>
        <div className="mt-2.5 flex gap-2 overflow-x-auto no-scrollbar">
          {filters.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`shrink-0 h-9 rounded-full px-3.5 text-[14px] font-medium transition ${
                filter === k ? "bg-teal-dark text-white" : "bg-white lg:bg-slate-100 text-slate-600 border border-slate-200 lg:border-0"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* phone: cards */}
      <ul className="md:hidden space-y-2">
        {rows.map((g) => (
          <GuestCard key={g.id} g={g} win={revealedByGuest.get(g.id)} lock={lock} onToggle={() => onToggle(g)} />
        ))}
      </ul>

      {/* tablet / desktop: table */}
      <div className="hidden md:block overflow-x-auto rounded-3xl lg:rounded-none bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 text-left">
            <tr>
              <th className="px-4 py-2.5 font-medium">No.</th>
              <th className="px-2 py-2.5 font-medium">Seat</th>
              <th className="px-2 py-2.5 font-medium">Name</th>
              <th className="px-2 py-2.5 font-medium">Company</th>
              <th className="px-2 py-2.5 font-medium">Time</th>
              <th className="px-2 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((g) => {
              const removed = g.status === "removed";
              return (
                <tr key={g.id} className={removed ? "bg-slate-50/70 text-slate-400" : ""}>
                  <td className="px-4 py-2.5 tabular-nums">{pad3(g.seqNo)}</td>
                  <td className="px-2 py-2.5 tabular-nums">{seatOf(g).label}</td>
                  <td className={`px-2 py-2.5 font-medium whitespace-nowrap ${removed ? "line-through" : ""}`}>
                    <TitleChip title={g.title} />
                    {g.fullName}
                  </td>
                  <td className="px-2 py-2.5 max-w-[220px] truncate">{g.company}</td>
                  <td className="px-2 py-2.5 text-xs text-slate-400">{fmtTime(g.createdAt)}</td>
                  <td className="px-2 py-2.5">
                    <StatusBadge g={g} win={revealedByGuest.get(g.id)} />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <ToggleButton removed={removed} lock={lock} onClick={() => onToggle(g)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {loaded && rows.length === 0 && <div className="py-12 text-center text-slate-400 text-[15px]">{q ? "No guests match your search." : "No guests yet."}</div>}
      {!loaded && <div className="py-12 text-center text-slate-400 text-[15px]">Loading…</div>}
    </section>
  );
}

function GuestCard({ g, win, lock, onToggle }: { g: Guest; win?: Draw; lock: boolean; onToggle: () => void }) {
  const removed = g.status === "removed";
  return (
    <li className={`flex items-center gap-3 rounded-2xl bg-white px-3 py-3 shadow-[0_1px_2px_rgba(0,0,0,.05)] ${removed ? "opacity-60" : ""}`}>
      <div className="w-12 shrink-0 text-center">
        <div className="text-[17px] font-bold tabular-nums text-teal-dark leading-none">{seatOf(g).label}</div>
        <div className="mt-1 text-[11px] tabular-nums text-slate-400">#{pad3(g.seqNo)}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className={`flex items-center text-[16px] font-semibold leading-tight ${removed ? "line-through" : ""}`}>
          <TitleChip title={g.title} />
          <span className="truncate">{g.fullName}</span>
        </div>
        <div className="mt-0.5 text-[13px] text-slate-500 truncate">{g.company}</div>
        <div className="mt-1 flex items-center gap-2">
          <StatusBadge g={g} win={win} />
          <span className="text-[11px] text-slate-400">{fmtTime(g.createdAt)}</span>
        </div>
      </div>
      <ToggleButton removed={removed} lock={lock} onClick={onToggle} big />
    </li>
  );
}

/** Destructive button that needs two presses within 4 seconds */
function DoublePressButton({ disabled, onConfirm }: { disabled?: boolean; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <button
      disabled={disabled}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setArmed(false), 4000);
          if (navigator.vibrate) navigator.vibrate(30);
          return;
        }
        window.clearTimeout(timer.current);
        setArmed(false);
        onConfirm();
      }}
      className={`mt-3 w-full min-h-[54px] rounded-2xl text-[16px] font-semibold text-white transition active:scale-[.99] disabled:opacity-40 ${
        armed ? "bg-red-700 animate-pulse ring-4 ring-red-200" : "bg-red-600"
      }`}
    >
      {armed ? "Press again to reset everything" : "↺ Reset all guests & prizes"}
    </button>
  );
}

function TitleChip({ title }: { title: string }) {
  return (
    <span
      className={`mr-1.5 inline-block shrink-0 w-7 text-[11px] font-semibold rounded px-1 py-px text-center ${
        title === "Mr" ? "bg-sky-100 text-sky-700" : "bg-pink-100 text-pink-700"
      }`}
    >
      {title}
    </span>
  );
}

function StatusBadge({ g, win }: { g: Guest; win?: Draw }) {
  const c = "inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium";
  if (g.status === "removed") return <span className={`${c} bg-slate-200 text-slate-600`}>Removed</span>;
  if (win) return <span className={`${c} bg-amber-100 text-amber-800 max-w-[180px] truncate`}>🏆 {prizeName(win.prizeId)}</span>;
  if (g.noShow) return <span className={`${c} bg-red-50 text-red-600`}>Not present</span>;
  return <span className={`${c} bg-emerald-50 text-emerald-700`}>Eligible</span>;
}

function ToggleButton({ removed, lock, onClick, big }: { removed: boolean; lock: boolean; onClick: () => void; big?: boolean }) {
  return (
    <button
      disabled={lock}
      onClick={onClick}
      className={`shrink-0 rounded-xl font-medium disabled:opacity-40 ${big ? "min-h-11 px-3.5 text-[14px]" : "px-2.5 py-1 text-xs"} ${
        removed ? "bg-teal/10 text-teal active:bg-teal/20" : "bg-red-50 text-red-600 active:bg-red-100"
      }`}
    >
      {removed ? "Restore" : "Remove"}
    </button>
  );
}

function Stat({ label, value, accent }: { label: string; value: number | string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl px-4 py-3 shadow-sm ${accent ? "bg-teal text-white" : "bg-white"}`}>
      <div className={`text-[13px] ${accent ? "text-white/80" : "text-slate-500"}`}>{label}</div>
      <div className="text-[28px] font-semibold leading-tight tabular-nums">{value}</div>
    </div>
  );
}

function TabButton({ active, onClick, label, pulse, children }: { active: boolean; onClick: () => void; label: string; pulse?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`relative flex flex-col items-center justify-center gap-0.5 h-[58px] text-[11px] font-medium ${active ? "text-teal" : "text-slate-400"}`}>
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
      {label}
      {pulse && <span className="absolute top-2 right-[calc(50%-18px)] h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse" />}
    </button>
  );
}

function MenuLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" className="flex h-14 items-center justify-center text-[17px] text-teal">
      {label}
    </a>
  );
}

export default function AdminPage() {
  return <AdminGate>{(u) => <Dashboard email={u.email} />}</AdminGate>;
}
