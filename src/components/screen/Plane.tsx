"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import { Decal } from "@react-three/drei";
import * as THREE from "three";
import { C, flagTexture, glowTexture, imageTexture } from "./textures";
import { Figure } from "./Figure";
import { SEATED, type CharacterSpec } from "./character";

/* ================================================================== */
/*  Airbus A350-900 in Vietnam Airlines livery (nose points +X)       */
/* ================================================================== */
const X_TAIL = -10.65;
const X_NOSE = 10.5;
const X_SPLIT = 7.6; // body / nose (the nose has its own high-resolution texture for the cockpit)

function radius(x: number) {
  if (x < -6.5) {
    const k = Math.max(0, (x - X_TAIL) / (-6.5 - X_TAIL));
    return 0.035 + 1.165 * Math.pow(Math.sin((k * Math.PI) / 2), 1.15);
  }
  if (x > 7.2) {
    const k = Math.max(0, (X_NOSE - x) / (X_NOSE - 7.2));
    return 1.2 * Math.pow(Math.sin((k * Math.PI) / 2), 0.6);
  }
  return 1.2;
}
/** centre line: the tail cone sweeps up, the nose droops slightly (A350 profile) */
export function centerY(x: number) {
  if (x < -6) return 0.62 * Math.pow((-6 - x) / (-6 - X_TAIL), 1.7);
  if (x > 7) return -0.13 * Math.pow((x - 7) / (X_NOSE - 7), 2);
  return 0;
}

function fuselagePart(x0: number, x1: number, n: number, closeStart: boolean, closeEnd: boolean) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    let r = radius(x);
    if ((i === 0 && closeStart) || (i === n && closeEnd)) r = 0.0005;
    pts.push(new THREE.Vector2(Math.max(0.0005, r), x));
  }
  const g = new THREE.LatheGeometry(pts, 96);
  g.rotateZ(-Math.PI / 2); // lathe axis Y -> X (nose +X)
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + centerY(pos.getX(i)));
  g.computeVertexNormals();
  return g;
}

/* ---------- liveries (u = around the body: 0.25 belly, 0.75 crown; v = along) ---------- */
function paintBase(g: CanvasRenderingContext2D, W: number, H: number) {
  g.fillStyle = C.teal;
  g.fillRect(0, 0, W, H);
  const b0 = 0.05,
    b1 = 0.45;
  g.fillStyle = "#f6f1e4";
  g.fillRect(b0 * W, 0, (b1 - b0) * W, H);
  g.fillStyle = C.gold;
  g.fillRect(b0 * W - 10, 0, 12, H);
  g.fillRect(b1 * W - 2, 0, 12, H);
  const grd = g.createLinearGradient(0.6 * W, 0, 0.9 * W, 0);
  grd.addColorStop(0, "rgba(255,255,255,0)");
  grd.addColorStop(0.5, "rgba(255,255,255,0.07)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0.6 * W, 0, 0.3 * W, H);
}

function bodyLivery() {
  const W = 2048,
    H = 1024;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  paintBase(g, W, H);
  const v = (x: number) => (x - X_TAIL) / (X_SPLIT - X_TAIL);
  // passenger windows: both sides, slightly above the centre line
  g.fillStyle = "#132b36";
  const doors = [-6.2, -1.2, 3.0, 6.6];
  for (const u of [1 - 0.05, 0.5 + 0.05]) {
    for (let x = -6.6; x < 6.4; x += 0.2) {
      if (doors.some((d) => Math.abs(x - d) < 0.32)) continue;
      g.beginPath();
      g.ellipse(u * W, (1 - v(x)) * H, 7, 4.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "rgba(255,255,255,0.5)";
    g.lineWidth = 2;
    for (const d of doors) g.strokeRect(u * W - 26, (1 - v(d)) * H - 12, 52, 24);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Cockpit "mask" (A350 style) + windscreen panes. Returns livery + alpha mask (holes) + glass mask. */
function noseTextures() {
  const W = 2048,
    H = 1024;
  const v = (x: number) => (x - X_SPLIT) / (X_NOSE - X_SPLIT);
  const mk = () => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    return [c, c.getContext("2d")!] as const;
  };
  const [cL, gL] = mk();
  paintBase(gL, W, H);
  const P = (du: number, vv: number) => [(0.75 + du) * W, (1 - vv) * H] as const;
  // mask outline as a function of the distance from the crown line
  const DM = 0.205; // half-width of the mask around the crown line (in u)
  const vHigh = (d: number) => v(9.72) - 0.27 * Math.pow(d / DM, 1.7);
  const vLow = (d: number) => v(9.36) - 0.22 * Math.pow(d / DM, 1.15);
  const maskPath = (g: CanvasRenderingContext2D) => {
    g.beginPath();
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const d = -DM + (2 * DM * i) / N;
      const [x, y] = P(d, vHigh(Math.abs(d)));
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    // swoosh back along the sides
    for (let i = N; i >= 0; i--) {
      const d = -DM + (2 * DM * i) / N;
      const [x, y] = P(d, vLow(Math.abs(d)) - (Math.abs(d) > 0.16 ? (Math.abs(d) - 0.16) * 1.6 : 0));
      g.lineTo(x, y);
    }
    g.closePath();
  };
  gL.fillStyle = "#0b0f12";
  maskPath(gL);
  gL.fill();
  // panes: [d0, d1] on each side of the crown line
  const panes: [number, number][] = [
    [0.006, 0.062],
    [0.072, 0.128],
    [0.138, 0.185],
  ];
  const panePath = (g: CanvasRenderingContext2D, d0: number, d1: number, s: number) => {
    const m = 0.02;
    g.beginPath();
    const N = 12;
    for (let i = 0; i <= N; i++) {
      const d = d0 + ((d1 - d0) * i) / N;
      const [x, y] = P(s * d, vHigh(d) - m);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    for (let i = N; i >= 0; i--) {
      const d = d0 + ((d1 - d0) * i) / N;
      const [x, y] = P(s * d, vLow(d) + m * 1.3);
      g.lineTo(x, y);
    }
    g.closePath();
  };
  // subtle frame highlight on the livery
  gL.strokeStyle = "rgba(255,255,255,.12)";
  gL.lineWidth = 3;
  for (const s of [-1, 1]) for (const [a, b] of panes) (panePath(gL, a, b, s), gL.stroke());

  // alpha: white = solid skin, black = hole for the windows
  const [cA, gA] = mk();
  gA.fillStyle = "#fff";
  gA.fillRect(0, 0, W, H);
  gA.fillStyle = "#000";
  for (const s of [-1, 1]) for (const [a, b] of panes) (panePath(gA, a, b, s), gA.fill());
  // glass: white only where the panes are
  const [cG, gG] = mk();
  gG.fillStyle = "#000";
  gG.fillRect(0, 0, W, H);
  gG.fillStyle = "#fff";
  for (const s of [-1, 1]) for (const [a, b] of panes) (panePath(gG, a, b, s), gG.fill());

  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { livery: tex(cL, true), alpha: tex(cA, false), glass: tex(cG, false) };
}

/* ---------- lofted surfaces (wings, winglets, tail) ---------- */
type Station = { le: THREE.Vector3; chord: number; thick: number; up: THREE.Vector3 };
const NACA = (u: number) => 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
function loft(st: Station[], mirrorZ = false) {
  const N = 28; // points per side of the airfoil
  const ring: number[] = [];
  const pos: number[] = [];
  const cols = N * 2;
  for (const s of st) {
    for (let k = 0; k < cols; k++) {
      // go round: upper TE->LE, lower LE->TE
      const upper = k < N;
      const j = upper ? N - 1 - k : k - N;
      const u = (1 - Math.cos((Math.PI * j) / (N - 1))) / 2;
      const yt = NACA(u) * s.thick * (upper ? 1 : -1);
      const p = s.le.clone().add(new THREE.Vector3(-u * s.chord, 0, 0)).addScaledVector(s.up, yt);
      if (mirrorZ) p.z = -p.z;
      pos.push(p.x, p.y, p.z);
    }
    ring.push(0);
  }
  const idx: number[] = [];
  for (let i = 0; i < st.length - 1; i++)
    for (let k = 0; k < cols; k++) {
      const a = i * cols + k,
        b = i * cols + ((k + 1) % cols),
        c = (i + 1) * cols + k,
        d = (i + 1) * cols + ((k + 1) % cols);
      if (mirrorZ) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  // cap the tip
  const last = (st.length - 1) * cols;
  const tip = st[st.length - 1];
  const center = tip.le.clone().add(new THREE.Vector3(-tip.chord * 0.45, 0, 0));
  if (mirrorZ) center.z = -center.z;
  const ci = pos.length / 3;
  pos.push(center.x, center.y, center.z);
  for (let k = 0; k < cols; k++) {
    const a = last + k,
      b = last + ((k + 1) % cols);
    if (mirrorZ) idx.push(a, ci, b);
    else idx.push(a, b, ci);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function wingStations(): Station[] {
  const st: Station[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const keys = [
    { z: 0.6, x: 2.0, c: 5.7, t: 0.32 },
    { z: 3.9, x: -0.35, c: 3.7, t: 0.2 },
    { z: 10.15, x: -4.05, c: 1.25, t: 0.08 },
  ];
  const y = (z: number) => -0.6 + (z - 0.6) * 0.066;
  for (let i = 0; i < keys.length - 1; i++) {
    const A = keys[i],
      B = keys[i + 1];
    const n = i === 0 ? 6 : 12;
    for (let j = 0; j < n; j++) {
      const k = j / n;
      const z = A.z + (B.z - A.z) * k;
      st.push({ le: new THREE.Vector3(A.x + (B.x - A.x) * k, y(z), z), chord: A.c + (B.c - A.c) * k, thick: A.t + (B.t - A.t) * k, up });
    }
  }
  // blended, curved A350 winglet
  const z0 = 10.15,
    y0 = y(z0),
    R = 0.6,
    PHI = 1.35;
  for (let j = 0; j <= 10; j++) {
    const phi = (PHI * j) / 10;
    st.push({
      le: new THREE.Vector3(-4.05 - 0.32 * (phi / PHI), y0 + R * (1 - Math.cos(phi)), z0 + R * Math.sin(phi)),
      chord: 1.25 - 0.45 * (phi / PHI),
      thick: 0.08 - 0.025 * (phi / PHI),
      up: new THREE.Vector3(0, Math.cos(phi), -Math.sin(phi)),
    });
  }
  const top = st[st.length - 1];
  for (let j = 1; j <= 5; j++) {
    const k = j / 5;
    st.push({
      le: new THREE.Vector3(top.le.x - 0.75 * Math.pow(k, 1.3), top.le.y + 0.85 * k, top.le.z + 0.12 * k),
      chord: 0.8 - 0.45 * k,
      thick: 0.055 - 0.02 * k,
      up: top.up.clone(),
    });
  }
  return st;
}

function lerpStations(a: { x: number; y: number; z: number; c: number; t: number }, b: typeof a, n: number, up: THREE.Vector3): Station[] {
  return Array.from({ length: n + 1 }, (_, j) => {
    const k = j / n;
    return {
      le: new THREE.Vector3(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k),
      chord: a.c + (b.c - a.c) * k,
      thick: a.t + (b.t - a.t) * k,
      up,
    };
  });
}

/* ---------- pilot ---------- */
const PILOT: CharacterSpec = {
  title: "Mr",
  avatar: { hair: "short", hairColor: 0, skin: 1, outfit: "suit", color: 0, shoes: "shoes", shoeColor: 1, hat: "none", beard: "none", face: "happy" },
  outfitOverride: "pilot",
};

function Cockpit() {
  const wave = useRef<THREE.Group>(null);
  const pilotRef = useRef<import("./Figure").FigureHandle>(null);
  const copilotRef = useRef<import("./Figure").FigureHandle>(null);
  const screen = useMemo(() => new THREE.MeshBasicMaterial({ color: "#2f7fd0", toneMapped: false }), []);
  const screen2 = useMemo(() => new THREE.MeshBasicMaterial({ color: "#36c27a", toneMapped: false }), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const w = Math.max(0, Math.sin(t * 0.6)) ; // waves every few seconds
    pilotRef.current?.apply({
      ...SEATED,
      yaw: 0,
      headYaw: Math.sin(t * 0.4) * 0.25,
      shR: 0.35 + w * 2.3,
      shOutR: 0.12 + w * 0.35,
      elR: 1.25 - w * 0.9 + Math.sin(t * 9) * 0.25 * w,
    });
    copilotRef.current?.apply({ ...SEATED, headYaw: -0.2 + Math.sin(t * 0.3) * 0.1, shL: 0.9, elL: 1.2, shR: 0.9, elR: 1.2, shOutL: -0.1, shOutR: -0.1 });
  });
  // the cockpit sits inside the nose; people are scaled to aircraft scale
  const S = 0.5;
  return (
    <group position={[8.45, -0.2, 0]}>
      {/* floor, glare shield and instrument panel */}
      <mesh position={[0.4, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.6, 1.4]} />
        <meshStandardMaterial color="#2b2f35" roughness={0.9} />
      </mesh>
      <mesh position={[0.82, 0.36, 0]}>
        <boxGeometry args={[0.14, 0.16, 1.05]} />
        <meshStandardMaterial color="#1a1d21" roughness={0.7} />
      </mesh>
      {[-0.3, -0.1, 0.1, 0.3].map((z, i) => (
        <mesh key={z} position={[0.745, 0.36, z]} rotation={[0, -Math.PI / 2, 0]} material={i % 2 ? screen2 : screen}>
          <planeGeometry args={[0.15, 0.11]} />
        </mesh>
      ))}
      <mesh position={[-0.2, 0.4, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.4, 1.2]} />
        <meshStandardMaterial color="#202429" roughness={0.9} />
      </mesh>
      {/* captain (left seat, waving) and first officer */}
      {[
        { z: -0.26, ref: pilotRef },
        { z: 0.26, ref: copilotRef },
      ].map(({ z, ref }) => (
        <group key={z} position={[0.18, 0, z]} rotation={[0, -Math.PI / 2, 0]} scale={S}>
          <mesh position={[0, 0.5, 0.25]}>
            <boxGeometry args={[0.55, 1.1, 0.14]} />
            <meshStandardMaterial color="#2d3238" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.5, 0.12, 0.5]} />
            <meshStandardMaterial color="#2d3238" roughness={0.6} />
          </mesh>
          <group ref={wave}>
            <Figure ref={ref} spec={PILOT} pose={SEATED} />
          </group>
        </group>
      ))}
      <pointLight position={[0.6, 0.5, 0]} intensity={0.8} distance={1.6} color="#bcd8ff" />
    </group>
  );
}

/* ================================================================== */
export function Plane({ shadows, ...props }: ThreeElements["group"] & { shadows?: boolean }) {
  const group = useRef<THREE.Group>(null);

  const body = useMemo(() => fuselagePart(X_TAIL, X_SPLIT, 240, true, false), []);
  const nose = useMemo(() => fuselagePart(X_SPLIT, X_NOSE, 120, false, true), []);
  const noseGlass = useMemo(() => {
    const g = nose.clone();
    const pos = g.attributes.position,
      nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * 0.006, pos.getY(i) + nor.getY(i) * 0.006, pos.getZ(i) + nor.getZ(i) * 0.006);
    return g;
  }, [nose]);
  const noseInner = useMemo(() => {
    const g = nose.clone();
    const pos = g.attributes.position,
      nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) - nor.getX(i) * 0.02, pos.getY(i) - nor.getY(i) * 0.02, pos.getZ(i) - nor.getZ(i) * 0.02);
    return g;
  }, [nose]);

  const wings = useMemo(() => {
    const st = wingStations();
    return [loft(st, false), loft(st, true)];
  }, []);
  const stabs = useMemo(() => {
    const yc = centerY(-8.6);
    const st = lerpStations({ x: -7.75, y: yc + 0.12, z: 0.1, c: 2.2, t: 0.16 }, { x: -9.4, y: yc + 0.32, z: 2.9, c: 0.8, t: 0.055 }, 10, new THREE.Vector3(0, 1, 0));
    return [loft(st, false), loft(st, true)];
  }, []);
  const fin = useMemo(() => {
    const st = lerpStations({ x: -6.85, y: 0.6, z: 0, c: 3.6, t: 0.3 }, { x: -9.25, y: 4.15, z: 0, c: 1.3, t: 0.1 }, 14, new THREE.Vector3(0, 0, 1));
    return loft(st, false);
  }, []);
  const nacelle = useMemo(() => {
    const pts = [
      [0.5, 1.55],
      [0.6, 1.5],
      [0.64, 1.3],
      [0.64, 0.4],
      [0.6, -0.6],
      [0.5, -1.25],
      [0.44, -1.4],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(pts, 48);
    g.rotateZ(-Math.PI / 2);
    return g;
  }, []);
  const lip = useMemo(() => {
    const g = new THREE.TorusGeometry(0.56, 0.06, 14, 48);
    g.rotateY(Math.PI / 2);
    return g;
  }, []);
  const blades = useMemo(() => {
    const pos: number[] = [],
      nor: number[] = [];
    for (let i = 0; i < 22; i++) {
      const b = new THREE.BoxGeometry(0.02, 0.42, 0.09);
      b.rotateY(0.5);
      b.translate(0, 0.3, 0);
      b.rotateX((i / 22) * Math.PI * 2);
      const q = b.toNonIndexed();
      pos.push(...(q.attributes.position.array as Float32Array));
      nor.push(...(q.attributes.normal.array as Float32Array));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    return g;
  }, []);

  /* ---------- materials ---------- */
  const bodyTex = useMemo(() => bodyLivery(), []);
  const noseTex = useMemo(() => noseTextures(), []);
  const wordmark = useMemo(() => imageTexture("/brand/wordmark-white.png"), []);
  const lotus = useMemo(() => imageTexture("/brand/lotus-gold.png"), []);
  const flag = useMemo(() => flagTexture(), []);
  const reg = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.font = "bold 40px Arial";
    g.textAlign = "center";
    g.fillText("VN-A2027", 128, 46);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const paint = useMemo(() => new THREE.MeshPhysicalMaterial({ map: bodyTex, roughness: 0.3, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.18 }), [bodyTex]);
  const nosePaint = useMemo(
    () => new THREE.MeshPhysicalMaterial({ map: noseTex.livery, alphaMap: noseTex.alpha, alphaTest: 0.5, roughness: 0.3, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.18 }),
    [noseTex],
  );
  const glass = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#0d2230",
        alphaMap: noseTex.glass,
        transparent: true,
        opacity: 0.42,
        roughness: 0.04,
        metalness: 0.6,
        clearcoat: 1,
        depthWrite: false,
      }),
    [noseTex],
  );
  const inner = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1d2126", roughness: 0.9, side: THREE.BackSide }), []);
  const tealMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: C.teal, roughness: 0.3, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.2 }), []);
  const wingMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#d3d9dd", roughness: 0.36, metalness: 0.45, clearcoat: 0.4 }), []);
  const greyMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#9aa3a9", roughness: 0.45, metalness: 0.6 }), []);
  const darkMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1a1f22", roughness: 0.5, metalness: 0.5 }), []);
  const chrome = useMemo(() => new THREE.MeshStandardMaterial({ color: "#eef1f3", roughness: 0.15, metalness: 1 }), []);
  const creamMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#f3eee2", roughness: 0.35, metalness: 0.1, clearcoat: 0.6 }), []);

  useEffect(() => {
    group.current?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !(m.material as THREE.Material).transparent) {
        m.castShadow = Boolean(shadows);
        m.receiveShadow = Boolean(shadows);
      }
    });
  }, [shadows]);

  const strobe = useRef<THREE.Sprite>(null);
  const beacon = useRef<THREE.Sprite[]>([]);
  const fans = useRef<THREE.Mesh[]>([]);
  const glow = useMemo(() => glowTexture(), []);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (strobe.current) strobe.current.visible = t % 1.2 < 0.07 || (t % 1.2 > 0.16 && t % 1.2 < 0.22);
    beacon.current.forEach((b) => b && (b.visible = (t + 0.5) % 1.4 < 0.18));
    fans.current.forEach((f) => f && (f.rotation.x += dt * 22));
  });

  const titleTilt = Math.asin(0.55 / 1.2);
  const wingTip = wingStations()[wingStations().length - 1];

  return (
    <group ref={group} {...props}>
      {/* fuselage + projected decals */}
      <mesh geometry={body} material={paint}>
        {[1, -1].map((s) => (
          <Decal
            key={s}
            position={[4.0, 0.55, s * 1.05]}
            rotation={s > 0 ? [-titleTilt, 0, 0] : [titleTilt, Math.PI, 0]}
            scale={[5.2, 5.2 * (116 / 943), 1.2]}
            map={wordmark}
            polygonOffsetFactor={-4}
          />
        ))}
        {[1, -1].map((s) => (
          <Decal key={`r${s}`} position={[-6.1, 0.78, s * 0.9]} rotation={s > 0 ? [-0.7, 0, 0] : [0.7, Math.PI, 0]} scale={[0.9, 0.22, 1]} map={reg} polygonOffsetFactor={-4} />
        ))}
      </mesh>
      <mesh geometry={nose} material={nosePaint} />
      <mesh geometry={noseInner} material={inner} />
      <mesh geometry={noseGlass} material={glass} renderOrder={2} />
      <Cockpit />
      {/* belly fairing */}
      <mesh position={[-0.6, -0.8, 0]} scale={[4.3, 0.46, 1.0]} material={creamMat}>
        <sphereGeometry args={[1, 48, 24]} />
      </mesh>

      {/* wings with blended winglets */}
      {wings.map((g, i) => (
        <mesh key={i} geometry={g} material={wingMat} />
      ))}
      {/* teal winglet tips */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[wingTip.le.x - 0.2, wingTip.le.y - 0.05, s * wingTip.le.z]} material={tealMat} rotation={[s * -0.15, 0, -0.55]}>
          <capsuleGeometry args={[0.035, 0.28, 4, 10]} />
        </mesh>
      ))}
      {/* flap-track fairings */}
      {[1, -1].flatMap((s) =>
        [2.8, 5.4, 7.6].map((zz, i) => (
          <mesh key={`${s}${i}`} position={[-3.3 - i * 0.55, -0.72 + zz * 0.066, s * zz]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.6]} material={wingMat}>
            <capsuleGeometry args={[0.085, 1.0, 4, 10]} />
          </mesh>
        )),
      )}
      {/* engines */}
      {[1, -1].map((s) => (
        <group key={s} position={[0.9, -1.2, 3.9 * s]}>
          <mesh geometry={nacelle} material={tealMat} />
          <mesh geometry={lip} material={chrome} position={[1.52, 0, 0]} />
          <mesh position={[1.25, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={darkMat}>
            <circleGeometry args={[0.56, 40]} />
          </mesh>
          <mesh ref={(m) => m && (fans.current[s > 0 ? 0 : 1] = m)} geometry={blades} material={greyMat} position={[1.3, 0, 0]} />
          <mesh position={[1.36, 0, 0]} rotation={[0, 0, -Math.PI / 2]} material={chrome}>
            <coneGeometry args={[0.15, 0.32, 24]} />
          </mesh>
          <mesh position={[-1.7, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={greyMat}>
            <coneGeometry args={[0.33, 0.75, 28]} />
          </mesh>
          <mesh position={[-0.2, 0.55, 0]} material={wingMat}>
            <boxGeometry args={[2.4, 0.42, 0.15]} />
          </mesh>
        </group>
      ))}
      {/* navigation lights at the wing tips */}
      <sprite position={[wingTip.le.x - 0.1, wingTip.le.y - 0.75, wingTip.le.z - 0.05]} scale={[0.9, 0.9, 1]}>
        <spriteMaterial map={glow} color="#3dff7a" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite position={[wingTip.le.x - 0.1, wingTip.le.y - 0.75, -(wingTip.le.z - 0.05)]} scale={[0.9, 0.9, 1]}>
        <spriteMaterial map={glow} color="#ff3a3a" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>

      {/* tail */}
      {stabs.map((g, i) => (
        <mesh key={i} geometry={g} material={wingMat} />
      ))}
      <mesh geometry={fin} material={tealMat}>
        {[1, -1].map((s) => (
          <Decal key={s} position={[-9.3, 2.5, s * 0.1]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} scale={[1.62, 1.62 * (116 / 193), 0.5]} map={lotus} polygonOffsetFactor={-4} />
        ))}
        {/* Vietnamese flag near the top of the fin */}
        {[1, -1].map((s) => (
          <Decal key={`f${s}`} position={[-9.82, 3.68, s * 0.06]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} scale={[0.5, 0.333, 0.4]} map={flag} polygonOffsetFactor={-4} />
        ))}
      </mesh>
      {/* lights: tail strobe + red beacons */}
      <sprite ref={strobe} position={[X_TAIL - 0.08, centerY(X_TAIL), 0]} scale={[1.6, 1.6, 1]}>
        <spriteMaterial map={glow} color="#ffffff" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      {[1.25, -1.25].map((y, i) => (
        <sprite key={y} ref={(el) => el && (beacon.current[i] = el)} position={[0.5, y, 0]} scale={[0.8, 0.8, 1]}>
          <spriteMaterial map={glow} color="#ff2a2a" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </group>
  );
}
