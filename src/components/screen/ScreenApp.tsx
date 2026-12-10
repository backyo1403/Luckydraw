"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import confetti from "canvas-confetti";
import QRCode from "qrcode";
import { getBackend, type Control, type Guest } from "@/lib/data";
import { useLive } from "@/lib/useLive";
import { EVENT, PRIZES } from "@/lib/config";
import { seatOf } from "@/lib/names";
import { appUrl } from "@/lib/urls";
import { SkyScene } from "./SkyScene";
import { Effects } from "./Effects";
import { CabinIdle, CabinScene, seatPeople, type Seated } from "./Cabin";
import { buildPlan, FLYIN_DURATION, T_TOUR, type Director, type Phase } from "./director";
import { chime, enableSound, fanfare, soundOn, startDrumroll, stopDrumroll, whoosh } from "./sound";

type SceneData = { drawId: string; people: Seated[]; winner: Seated | null; prizeId: string };

export default function ScreenApp() {
  const { guests, control, loaded } = useLive(true);
  const director = useRef<Director>({ phase: "idle", t0: performance.now(), plan: null });
  const [phase, setPhase] = useState<Phase>("idle");
  const [scene, setScene] = useState<SceneData | null>(null);
  const [fade, setFade] = useState(0);
  const [showReveal, setShowReveal] = useState(false);
  const [showPrize, setShowPrize] = useState(false);
  const [touring, setTouring] = useState(false);
  const [sound, setSound] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [qr, setQr] = useState("");
  const [hq, setHq] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem("vna-gala-quality") === "low") setHq(false);
    } catch {}
  }, []);
  const toggleQuality = () => {
    setHq((v) => {
      try {
        localStorage.setItem("vna-gala-quality", v ? "low" : "high");
      } catch {}
      return !v;
    });
  };
  const revealRef = useRef(false);
  const timers = useRef<number[]>([]);
  const played = useRef<string | null>(null);
  const guestsRef = useRef<Guest[]>(guests);
  guestsRef.current = guests;

  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const clearTimers = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };

  const viewRef = useRef(control.view);
  viewRef.current = control.view;
  const prepare = useCallback((c: Control): { data: SceneData; plan: ReturnType<typeof buildPlan> } | null => {
    if (!c.drawId || !c.guestId || !c.prizeId) return null;
    const { people, rows } = seatPeople(guestsRef.current);
    let winner = people.find((p) => p.guest.id === c.guestId) ?? null;
    if (!winner) {
      const g = guestsRef.current.find((x) => x.id === c.guestId);
      if (g) {
        const s = seatOf(g);
        winner = { guest: g, x: [-1.86, -1.3, -0.74, 0.74, 1.3, 1.86][s.col], z: (s.row - 1) * 1.0 };
        people.push(winner);
      }
    }
    const seat = winner ? seatOf(winner.guest) : { row: 1, col: 0 };
    const plan = buildPlan(Math.max(rows, seat.row), seat.row, seat.col);
    return { data: { drawId: c.drawId, people, winner, prizeId: c.prizeId }, plan };
  }, []);

  const burst = () => {
    const opts = { zIndex: 3000, colors: ["#d1a43a", "#f3d98f", "#3cb7a9", "#ffffff", "#e0484f"] };
    confetti({ ...opts, particleCount: 160, spread: 100, startVelocity: 55, origin: { x: 0.5, y: 0.75 } });
    setTimeout(() => {
      confetti({ ...opts, particleCount: 90, angle: 60, spread: 70, origin: { x: 0, y: 0.8 } });
      confetti({ ...opts, particleCount: 90, angle: 120, spread: 70, origin: { x: 1, y: 0.8 } });
    }, 350);
  };

  const startSequence = useCallback(
    (c: Control) => {
      const prep = prepare(c);
      if (!prep) return;
      clearTimers();
      stopDrumroll();
      played.current = c.drawId;
      revealRef.current = false;
      setShowReveal(false);
      setShowPrize(false);
      setTouring(false);
      const { data, plan } = prep;
      // from the sky we fly into a window; from the idle cabin view we just dip to white
      const fromCabin = (viewRef.current ?? "plane") === "cabin";
      const delay = fromCabin ? 650 : FLYIN_DURATION * 1000;
      director.current = { phase: "flyin", t0: performance.now(), plan };
      if (!fromCabin) {
        setPhase("flyin");
        whoosh();
      }
      later(delay - 650, () => setFade(1));
      later(delay, () => {
        director.current = { phase: "cabin", t0: performance.now(), plan };
        setScene(data);
        setPhase("cabin");
        setTimeout(() => setFade(0), 120);
        setTouring(true);
        later(T_TOUR * 1000, () => setTouring(false));
        later(14500, () => {
          setShowPrize(true);
          chime();
        });
        later(18600, () => {
          startDrumroll();
        });
        later(plan.tReveal * 1000, () => {
          stopDrumroll();
          fanfare();
          burst();
        });
        later(plan.tReveal * 1000 + 900, () => {
          setShowReveal(true);
          getBackend()
            .markRevealed(data.drawId)
            .catch((e) => console.error(e));
        });
        later(plan.tReveal * 1000 + 2600, burst);
      });
    },
    [prepare],
  );

  const jumpToReveal = useCallback(
    (c: Control) => {
      const prep = prepare(c);
      if (!prep) return;
      clearTimers();
      played.current = c.drawId;
      const { data, plan } = prep;
      director.current = { phase: "cabin", t0: performance.now() - plan.tEnd * 1000, plan };
      revealRef.current = true;
      setScene(data);
      setPhase("cabin");
      setShowPrize(true);
      setShowReveal(true);
    },
    [prepare],
  );

  const backToSky = useCallback(() => {
    clearTimers();
    stopDrumroll();
    setFade(1);
    later(650, () => {
      director.current = { phase: "idle", t0: performance.now(), plan: null };
      setPhase("idle");
      setScene(null);
      setShowReveal(false);
      setShowPrize(false);
      revealRef.current = false;
      setTimeout(() => setFade(0), 120);
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (control.state === "drawing" && control.drawId && played.current !== control.drawId) startSequence(control);
    else if (control.state === "revealed" && control.drawId && played.current !== control.drawId) jumpToReveal(control);
    else if (control.state === "idle" && director.current.phase !== "idle") backToSky();
  }, [control, loaded, startSequence, jumpToReveal, backToSky]);

  useEffect(() => () => clearTimers(), []);
  useEffect(() => {
    // test hook: window.__vnaDirector.current.freeze = 12 (seconds) freezes the animation
    (window as unknown as { __vnaDirector: typeof director }).__vnaDirector = director;
  }, []);

  // QR code + hide the buttons when the mouse is idle
  useEffect(() => {
    QRCode.toDataURL(appUrl("/checkin"), { margin: 1, width: 300, color: { dark: "#064a5c" } }).then(setQr);
    let h: number;
    const onMove = () => {
      setChrome(true);
      clearTimeout(h);
      h = window.setTimeout(() => setChrome(false), 2500);
    };
    window.addEventListener("mousemove", onMove);
    onMove();
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  const idleSeats = useMemo(() => seatPeople(guests), [guests]);
  const onboard = useMemo(() => guests.filter((g) => g.status === "active").length, [guests]);
  const prize = scene ? PRIZES.find((p) => p.id === scene.prizeId) : undefined;
  const winner = scene?.winner?.guest;

  return (
    <div className="fixed inset-0 bg-black overflow-hidden select-none" style={{ cursor: chrome ? "default" : "none" }}>
      <Canvas key={hq ? "hq" : "lq"} shadows={hq ? "soft" : false} camera={{ fov: 45, position: [30, 6, 10], near: 0.05, far: 1500 }} dpr={hq ? [1, 1.75] : [1, 1.25]} gl={{ antialias: false, powerPreference: "high-performance" }}>
        {phase === "cabin" && scene ? (
          <CabinScene key={scene.drawId} director={director} people={scene.people} winner={scene.winner} prizeId={scene.prizeId} revealRef={revealRef} hq={hq} />
        ) : (
          (control.view ?? "plane") === "cabin" && phase === "idle" ? (
            <CabinIdle people={idleSeats.people} rows={idleSeats.rows} hq={hq} />
          ) : (
            <SkyScene director={director} hq={hq} view={(control.view ?? "plane") === "pilot" ? "pilot" : "plane"} />
          )
        )}
        <Effects hq={hq} cabin={(phase === "cabin" && !!scene) || (phase === "idle" && control.view === "cabin")} />
      </Canvas>

      {/* ---- idle HUD ---- */}
      <div className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${phase === "idle" ? "opacity-100" : "opacity-0"}`} style={{ zIndex: 1000 }}>
        <img src="/brand/logo-white-full.png" alt="" className="absolute left-[3vw] top-[4vh] h-[5vh] w-auto drop-shadow" />
        <div className="absolute inset-x-0 bottom-0 h-[30vh] bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute left-[3vw] bottom-[5vh] text-white">
          <div className="text-[1.6vh] tracking-[.45em] text-[#ecd08a] font-semibold">
            FLIGHT {EVENT.flight} · {EVENT.dateLong}
          </div>
          <div className="mt-[1vh] text-[5.2vh] font-semibold leading-none drop-shadow-lg">
            {EVENT.from} <span className="text-[#ecd08a] mx-[0.6vw]">✈</span> {EVENT.to}
          </div>
          <div className="mt-[1.2vh] text-[2vh] text-white/75">{EVENT.gate}</div>
        </div>
        <div className="absolute right-[3vw] bottom-[5vh] flex items-end gap-[1.6vw] text-white">
          <div className="text-right">
            <div className="text-[1.6vh] tracking-[.25em] text-white/70">PASSENGERS ON BOARD</div>
            <div className="text-[9vh] font-bold leading-none text-[#ecd08a] tabular-nums drop-shadow-lg">{onboard}</div>
          </div>
          {qr && (
            <div className="rounded-[1.2vh] bg-white p-[0.8vh] text-center">
              <img src={qr} alt="" className="h-[14vh] w-[14vh]" />
              <div className="text-[1.3vh] font-semibold text-[#064a5c] mt-[0.3vh]">Scan to check in</div>
            </div>
          )}
        </div>
      </div>

      {/* ---- tour HUD ---- */}
      <div className={`pointer-events-none absolute inset-x-0 bottom-[6vh] flex justify-center transition-opacity duration-700 ${phase === "cabin" && touring ? "opacity-100" : "opacity-0"}`} style={{ zIndex: 1000 }}>
        <div className="rounded-full bg-black/45 backdrop-blur px-[2.2vw] py-[1vh] text-center text-white">
          <div className="text-[1.6vh] tracking-[.45em] text-[#ecd08a] font-semibold">WELCOME ABOARD {EVENT.flight}</div>
          <div className="text-[2.6vh] font-semibold">{scene?.people.length ?? 0} passengers on board tonight</div>
        </div>
      </div>

      {/* ---- draw HUD ---- */}
      <div className={`pointer-events-none absolute inset-x-0 top-0 transition-opacity duration-700 ${phase === "cabin" && !showReveal && !touring ? "opacity-100" : "opacity-0"}`} style={{ zIndex: 1000 }}>
        <div className="mx-auto mt-[3vh] w-fit text-center">
          <div className="mx-auto w-fit rounded-full bg-[#064a5c]/85 px-[1.4vw] py-[0.5vh] text-[1.8vh] tracking-[.6em] text-[#ecd08a] font-semibold">LUCKY DRAW</div>
          <div className={`mt-[0.8vh] rounded-full bg-black/45 backdrop-blur px-[2vw] py-[0.8vh] text-white text-[3vh] font-semibold transition-all duration-700 ${showPrize ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2"}`}>
            {prize?.name}
          </div>
        </div>
      </div>

      {/* ---- reveal ---- */}
      {showReveal && prize && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[3vh] flex justify-center animate-float-up" style={{ zIndex: 1100 }}>
          <div className="relative overflow-hidden rounded-[2.4vh] px-[3.5vw] py-[2.4vh] text-center shadow-[0_2vh_8vh_rgba(0,0,0,.6)] shine" style={{ background: "linear-gradient(135deg,#f6dea0 0%,#d4a640 45%,#a8802b 100%)", minWidth: "46vw" }}>
            <div className="text-[1.8vh] tracking-[.5em] text-white/90 font-semibold">CONGRATULATIONS</div>
            <div className="mt-[1vh] text-[5.6vh] font-bold text-white leading-none drop-shadow">
              {winner ? `${winner.title}. ${winner.fullName}` : "—"}
            </div>
            <div className="mt-[1vh] text-[2.4vh] text-[#3b2a07]/85 font-medium">
              {winner?.company}
              {winner ? ` · Seat ${seatOf(winner).label}` : ""}
            </div>
            <div className="mt-[1.8vh] inline-block rounded-full bg-white/95 px-[2vw] py-[0.9vh] text-[3vh] font-bold text-[#064a5c]">🎁 {prize.name}</div>
          </div>
        </div>
      )}

      {/* ---- scene transition ---- */}
      <div className="pointer-events-none absolute inset-0 bg-white transition-opacity duration-500" style={{ opacity: fade, zIndex: 2000 }} />

      {/* ---- controls ---- */}
      <div className={`absolute right-[1.5vw] top-[2vh] flex gap-2 transition-opacity ${chrome ? "opacity-100" : "opacity-0"}`} style={{ zIndex: 2500 }}>
        <button
          onClick={() => {
            enableSound();
            setTimeout(() => setSound(soundOn()), 100);
          }}
          className="rounded-lg bg-black/50 px-3 py-2 text-sm text-white backdrop-blur hover:bg-black/70"
        >
          {sound ? "🔊 Sound on" : "🔇 Turn on sound"}
        </button>
        <button
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
          className="rounded-lg bg-black/50 px-3 py-2 text-sm text-white backdrop-blur hover:bg-black/70"
        >
          ⛶ Full screen
        </button>
        <button onClick={toggleQuality} className="rounded-lg bg-black/50 px-3 py-2 text-sm text-white backdrop-blur hover:bg-black/70">
          {hq ? "✨ Quality: High" : "⚡ Quality: Fast"}
        </button>
      </div>
    </div>
  );
}
