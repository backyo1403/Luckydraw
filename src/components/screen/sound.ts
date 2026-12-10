// Sound effects synthesised with WebAudio (no audio files needed)
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let rollStop: (() => void) | null = null;

export function enableSound() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
}
export const soundOn = () => !!ctx && ctx.state === "running";

function noiseBuffer(sec: number) {
  const b = ctx!.createBuffer(1, ctx!.sampleRate * sec, ctx!.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

export function whoosh() {
  if (!soundOn()) return;
  const c = ctx!, t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(3.5);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(200, t);
  f.frequency.exponentialRampToValueAtTime(2400, t + 3);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 2.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
  src.connect(f).connect(g).connect(master!);
  src.start(t);
  src.stop(t + 3.5);
}

export function chime() {
  if (!soundOn()) return;
  const c = ctx!, t = c.currentTime;
  [880, 1318.5].forEach((fq, i) => {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.value = fq;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t + i * 0.35);
    g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.35 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.35 + 1.4);
    o.connect(g).connect(master!);
    o.start(t + i * 0.35);
    o.stop(t + i * 0.35 + 1.5);
  });
}

export function startDrumroll() {
  if (!soundOn()) return;
  stopDrumroll();
  const c = ctx!;
  const buf = noiseBuffer(0.08);
  const bus = c.createGain();
  bus.gain.value = 0.12;
  bus.connect(master!);
  let alive = true;
  let n = 0;
  const tick = () => {
    if (!alive) return;
    const t = c.currentTime;
    for (let i = 0; i < 8; i++) {
      const at = t + i * 0.055;
      const s = c.createBufferSource();
      s.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 900 + Math.random() * 200;
      const g = c.createGain();
      g.gain.setValueAtTime(0.6 + Math.random() * 0.4, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
      s.connect(f).connect(g).connect(bus);
      s.start(at);
    }
    n++;
    bus.gain.setTargetAtTime(Math.min(0.5, 0.12 + n * 0.012), t, 0.3);
    setTimeout(tick, 440);
  };
  tick();
  rollStop = () => {
    alive = false;
    bus.gain.setTargetAtTime(0, c.currentTime, 0.05);
  };
}
export function stopDrumroll() {
  rollStop?.();
  rollStop = null;
}

export function fanfare() {
  if (!soundOn()) return;
  const c = ctx!, t = c.currentTime;
  // cymbal
  const s = c.createBufferSource();
  s.buffer = noiseBuffer(2.5);
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 5000;
  const cg = c.createGain();
  cg.gain.setValueAtTime(0.35, t);
  cg.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
  s.connect(hp).connect(cg).connect(master!);
  s.start(t);
  const notes: [number, number, number][] = [
    [523.25, 0, 0.18], [659.25, 0.16, 0.18], [783.99, 0.32, 0.18], [1046.5, 0.5, 1.6],
    [659.25, 0.5, 1.6], [783.99, 0.5, 1.6], [523.25, 0.5, 1.6],
  ];
  notes.forEach(([fq, at, dur]) => {
    for (const type of ["triangle", "sawtooth"] as OscillatorType[]) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = fq;
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 2600;
      const g = c.createGain();
      const peak = type === "triangle" ? 0.16 : 0.05;
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.exponentialRampToValueAtTime(peak, t + at + 0.03);
      g.gain.setValueAtTime(peak, t + at + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      o.connect(lp).connect(g).connect(master!);
      o.start(t + at);
      o.stop(t + at + dur + 0.05);
    }
  });
}
