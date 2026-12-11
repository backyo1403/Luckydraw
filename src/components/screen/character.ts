// Chibi-style 3D characters (big head, big glossy eyes, toy-like finish).
//
// A character = a small skeleton (bones) + a body + separate clothing modules
// (jacket, shirt, tie, trousers, skirt, áo dài, pilot uniform, shoes) + hair.
// Every piece is attached to a bone, so the same character can sit, stand, walk and wave.
// Characters face -Z in their local space; +X is their right-hand side.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Title } from "@/lib/names";
import { FACES, HAIR_COLORS, OUTFIT_COLORS, SHOE_COLORS, SKIN_TONES, type Avatar, type Face, type Outfit } from "@/lib/avatar";

/* ================================================================== */
/*  Skeleton & poses                                                  */
/* ================================================================== */
export const BONES = [
  "root",
  "pelvis",
  "spine",
  "neck",
  "head",
  "shL",
  "elL",
  "handL",
  "shR",
  "elR",
  "handR",
  "hipL",
  "kneeL",
  "ankleL",
  "hipR",
  "kneeR",
  "ankleR",
  "skirt",
  "skirt2",
] as const;
export type Bone = (typeof BONES)[number];

export type Pose = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pelvisY: number;
  pelvisZ: number;
  lean: number;
  hipL: number;
  hipR: number;
  kneeL: number;
  kneeR: number;
  shL: number;
  shR: number;
  shOutL: number;
  shOutR: number;
  elL: number;
  elR: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
};

export const SEATED: Pose = {
  x: 0, y: 0, z: 0, yaw: 0,
  pelvisY: 0.6, pelvisZ: 0.03, lean: 0.08,
  hipL: 1.5, hipR: 1.5, kneeL: -1.45, kneeR: -1.45,
  shL: 0.35, shR: 0.35, shOutL: 0.12, shOutR: 0.12, elL: 1.25, elR: 1.25,
  headPitch: 0, headYaw: 0, headRoll: 0,
};

export const STANDING: Pose = {
  ...SEATED,
  pelvisY: 0.81, pelvisZ: 0, lean: 0,
  hipL: 0, hipR: 0, kneeL: 0, kneeR: 0,
  shL: 0.05, shR: 0.05, shOutL: 0.1, shOutR: 0.1, elL: 0.15, elR: 0.15,
};

/** both hands in front of the chest, holding something */
export const HOLD = { shL: 0.95, shR: 0.95, shOutL: -0.32, shOutR: -0.32, elL: 1.05, elR: 1.05 };
/** arms raised, showing something to the audience */
export const PRESENT = { shL: 1.2, shR: 1.2, shOutL: -0.26, shOutR: -0.26, elL: 0.75, elR: 0.75 };

/** arms hanging relaxed, swinging a little while walking (left arm opposite the left leg) */
export function relaxedArms(phase: number, walking: number) {
  const s = Math.sin(phase) * walking;
  return {
    shL: 0.03 - 0.3 * s,
    shR: 0.03 + 0.3 * s,
    shOutL: 0.15,
    shOutR: 0.15,
    elL: 0.2 + 0.18 * Math.max(0, -s),
    elR: 0.2 + 0.18 * Math.max(0, s),
  };
}

export function lerpPose(a: Pose, b: Pose, k: number): Pose {
  const o = { ...a };
  for (const key of Object.keys(a) as (keyof Pose)[]) o[key] = a[key] + (b[key] - a[key]) * k;
  return o;
}

/** Walking cycle on top of a standing pose */
export function walkPose(base: Pose, phase: number, amount: number): Pose {
  const s = Math.sin(phase);
  const p = { ...base };
  p.hipL = base.hipL + 0.45 * s * amount;
  p.hipR = base.hipR - 0.45 * s * amount;
  p.kneeL = base.kneeL - Math.max(0, -Math.sin(phase - 0.6)) * 0.7 * amount;
  p.kneeR = base.kneeR - Math.max(0, Math.sin(phase - 0.6)) * 0.7 * amount;
  p.pelvisY = base.pelvisY - Math.abs(Math.cos(phase)) * 0.015 * amount;
  return p;
}

export class Skeleton {
  bones = {} as Record<Bone, THREE.Object3D>;
  constructor() {
    for (const b of BONES) this.bones[b] = new THREE.Object3D();
    const B = this.bones;
    const link = (parent: Bone, child: Bone, x: number, y: number, z: number) => {
      B[parent].add(B[child]);
      B[child].position.set(x, y, z);
    };
    link("root", "pelvis", 0, 0.8, 0);
    link("pelvis", "spine", 0, 0.02, 0);
    link("spine", "neck", 0, 0.41, 0);
    link("neck", "head", 0, 0.045, 0);
    link("spine", "shL", -0.168, 0.355, 0);
    link("shL", "elL", 0, -0.235, 0);
    link("elL", "handL", 0, -0.225, 0);
    link("spine", "shR", 0.168, 0.355, 0);
    link("shR", "elR", 0, -0.235, 0);
    link("elR", "handR", 0, -0.225, 0);
    link("pelvis", "hipL", -0.085, -0.03, 0);
    link("hipL", "kneeL", 0, -0.33, 0);
    link("kneeL", "ankleL", 0, -0.38, 0);
    link("pelvis", "hipR", 0.085, -0.03, 0);
    link("hipR", "kneeR", 0, -0.33, 0);
    link("kneeR", "ankleR", 0, -0.38, 0);
    link("pelvis", "skirt", 0, 0.0, 0);
    link("skirt", "skirt2", 0, -0.33, 0);
  }
  apply(p: Pose) {
    const B = this.bones;
    B.root.position.set(p.x, p.y, p.z);
    B.root.rotation.set(0, p.yaw, 0);
    B.pelvis.position.set(0, p.pelvisY, p.pelvisZ);
    B.spine.rotation.set(p.lean, 0, 0);
    B.head.rotation.set(p.headPitch, p.headYaw, p.headRoll, "YXZ");
    B.shL.rotation.set(p.shL, 0, -p.shOutL);
    B.shR.rotation.set(p.shR, 0, p.shOutR);
    B.elL.rotation.set(p.elL, 0, 0);
    B.elR.rotation.set(p.elR, 0, 0);
    B.hipL.rotation.set(p.hipL, 0, -0.03);
    B.hipR.rotation.set(p.hipR, 0, 0.03);
    B.kneeL.rotation.set(p.kneeL, 0, 0);
    B.kneeR.rotation.set(p.kneeR, 0, 0);
    B.ankleL.rotation.set(-(p.hipL + p.kneeL), 0, 0);
    B.ankleR.rotation.set(-(p.hipR + p.kneeR), 0, 0);
    B.skirt.rotation.set(((p.hipL + p.hipR) / 2) * 0.96 + Math.abs(p.hipL - p.hipR) / 2, 0, 0);
    B.skirt2.rotation.set((p.kneeL + p.kneeR) / 2, 0, 0);
    B.root.updateMatrixWorld(true);
  }
}

/* ================================================================== */
/*  Geometry library                                                  */
/* ================================================================== */
const lathe = (pts: [number, number][], seg = 28, zScale = 0.7) => {
  const g = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );
  g.scale(1, 1, zScale);
  g.computeVertexNormals();
  return g;
};
const capsule = (r: number, len: number, cy: number) => {
  const g = new THREE.CapsuleGeometry(r, len, 6, 14);
  g.translate(0, cy, 0);
  return g;
};

/**
 * A lofted tube: elliptical sections stacked along Y (from top to bottom).
 * Each section is [y, rx, rz, cz]. `arc` keeps only part of the ellipse (an open shell),
 * centred on the front (-Z). Faces point outwards.
 */
type Sec = [number, number, number, number?];
const loft = (secs: Sec[], seg = 32, arc = Math.PI * 2) => {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const t0 = Math.PI - arc / 2;
  secs.forEach(([y, rx, rz, cz = 0], i) => {
    for (let j = 0; j <= seg; j++) {
      const th = t0 + (arc * j) / seg;
      pos.push(rx * Math.sin(th), y, cz + rz * Math.cos(th));
      uv.push(j / seg, 1 - i / (secs.length - 1));
    }
  });
  const row = seg + 1;
  for (let i = 0; i < secs.length - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * row + j,
        b = (i + 1) * row + j,
        c = a + 1,
        d = b + 1;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
/** the same tube turned to run along -Z (forwards): y -> forward distance, rz -> height, cz -> height offset */
const loftFwd = (secs: Sec[], seg = 28) => {
  const g = loft([...secs].reverse(), seg); // listed back-to-front, lofted front-to-back
  g.rotateX(-Math.PI / 2);
  return g;
};
const cone = (rTop: number, rBot: number, h: number, seg = 32, open = false) => {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 3, open);
  g.translate(0, h / 2, 0); // base at the origin
  return g;
};

// torso shapes (r, y) from the bottom of the jacket to the neck opening
const TORSO_M: [number, number][] = [
  [0.001, -0.08], [0.15, -0.075], [0.172, -0.02], [0.168, 0.1], [0.163, 0.2], [0.178, 0.3], [0.188, 0.355], [0.165, 0.4], [0.1, 0.425], [0.06, 0.432], [0.001, 0.433],
];
const TORSO_F: [number, number][] = [
  [0.001, -0.06], [0.16, -0.055], [0.172, 0.0], [0.142, 0.15], [0.155, 0.26], [0.168, 0.33], [0.156, 0.385], [0.09, 0.42], [0.058, 0.428], [0.001, 0.429],
];

const vShape = () => {
  const sh = new THREE.Shape();
  sh.moveTo(-0.072, 0.418);
  sh.lineTo(0.072, 0.418);
  sh.lineTo(0, 0.19);
  sh.closePath();
  return new THREE.ShapeGeometry(sh);
};
const HEAD_R = 0.17;
const HEAD_SCALE: [number, number, number] = [1, 0.98, 0.95];
const H: [number, number, number] = [0, 0.165, 0]; // head centre relative to the head bone

export const GEO: Record<string, () => THREE.BufferGeometry> = {
  // body (skin)
  head: () => new THREE.SphereGeometry(HEAD_R, 40, 30),
  face: () => new THREE.SphereGeometry(HEAD_R + 0.0016, 32, 24, Math.PI * 1.5 - 0.85, 1.7, Math.PI / 2 - 0.75, 1.35),
  ear: () => new THREE.SphereGeometry(0.04, 14, 10),
  nose: () => new THREE.SphereGeometry(0.022, 12, 10),
  neck: () => new THREE.CylinderGeometry(0.047, 0.052, 0.08, 14),
  armUpper: () => capsule(0.05, 0.17, -0.115),
  armLower: () => capsule(0.044, 0.16, -0.11),
  hand: () => new THREE.SphereGeometry(0.047, 14, 12),
  thumb: () => new THREE.SphereGeometry(0.019, 10, 8),
  legUpper: () => capsule(0.066, 0.25, -0.165),
  legLower: () => capsule(0.056, 0.3, -0.19),
  // clothing modules
  torsoM: () => lathe(TORSO_M, 32, 0.68),
  torsoF: () => lathe(TORSO_F, 32, 0.72),
  vee: vShape,
  tie: () => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.016, 0.39);
    sh.lineTo(0.016, 0.39);
    sh.lineTo(0.026, 0.2);
    sh.lineTo(0, 0.17);
    sh.lineTo(-0.026, 0.2);
    sh.closePath();
    return new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1 });
  },
  knot: () => new THREE.SphereGeometry(0.02, 10, 8),
  lapel: () => new THREE.BoxGeometry(0.034, 0.21, 0.014),
  button: () => new THREE.SphereGeometry(0.011, 8, 6),
  collar: () => new THREE.CylinderGeometry(0.061, 0.068, 0.045, 18, 1, true),
  sleeveUpper: () => capsule(0.061, 0.16, -0.11),
  sleeveShort: () => capsule(0.063, 0.05, -0.05),
  sleeveLower: () => capsule(0.054, 0.15, -0.105),
  cuff: () => new THREE.CylinderGeometry(0.05, 0.05, 0.025, 14),
  trouserUpper: () => capsule(0.083, 0.24, -0.165),
  trouserLower: () => capsule(0.071, 0.28, -0.19),
  // skirts (standing): a flared tube from the waist
  skirt: () => loft([[0.03, 0.172, 0.13], [-0.06, 0.19, 0.145], [-0.2, 0.22, 0.17], [-0.36, 0.25, 0.2], [-0.5, 0.27, 0.215], [-0.51, 0.267, 0.212]], 36),
  // skirt (seated): one closed tube over both thighs, from the hips to just past the knees
  lapSkirt: () =>
    loft(
      [[0.085, 0.02, 0.02, 0.045], [0.07, 0.12, 0.06, 0.045], [0.035, 0.172, 0.076, 0.045], [-0.04, 0.182, 0.08, 0.045], [-0.2, 0.18, 0.079, 0.045], [-0.33, 0.176, 0.076, 0.045], [-0.38, 0.16, 0.068, 0.045], [-0.405, 0.1, 0.045, 0.045], [-0.414, 0.02, 0.015, 0.045]],
      32,
    ),
  // the part of the skirt that hangs from the knees over the shins (seated)
  shinSkirt: () =>
    loft([[0.09, 0.15, 0.07, 0.0], [0.04, 0.18, 0.085, 0.0], [-0.06, 0.186, 0.088, 0.0], [-0.2, 0.195, 0.092, 0.0], [-0.3, 0.202, 0.095, 0.0], [-0.31, 0.198, 0.092, 0.0]], 32),
  // rounds the dress over the knees and fills the hollow behind them (seated)
  kneeWrap: () => new THREE.SphereGeometry(1, 28, 18),
  // the hips/seat, so there is no gap between the bodice and the lap (seated)
  hips: () => new THREE.SphereGeometry(0.19, 28, 18),
  // áo dài: front and back panels are curved shells that wrap the legs (side slits stay open)
  aoUpper: () => loft([[0.04, 0.165, 0.122], [-0.12, 0.19, 0.14], [-0.36, 0.215, 0.155]], 28, Math.PI * 0.86),
  aoLower: () => loft([[0.03, 0.212, 0.152], [-0.2, 0.225, 0.158], [-0.37, 0.235, 0.162]], 28, Math.PI * 0.86),
  aoLap: () => loft([[0.075, 0.17, 0.09, 0.04], [0.03, 0.19, 0.102, 0.04], [-0.12, 0.192, 0.095, 0.04], [-0.4, 0.192, 0.095, 0.04], [-0.42, 0.17, 0.085, 0.04], [-0.43, 0.02, 0.02, 0.04]], 30),
  aoShin: () => loft([[0.09, 0.17, 0.085, 0.0], [0.03, 0.19, 0.095, 0.0], [-0.15, 0.198, 0.1, 0.0], [-0.33, 0.205, 0.104, 0.0]], 28, Math.PI * 1.0),
  epaulette: () => new THREE.BoxGeometry(0.075, 0.014, 0.05),
  hat: () => new THREE.CylinderGeometry(0.175, 0.165, 0.085, 28),
  brim: () => new THREE.CylinderGeometry(0.19, 0.19, 0.012, 28),
  hatBand: () => new THREE.CylinderGeometry(0.168, 0.168, 0.022, 28, 1, true),
  badge: () => new THREE.SphereGeometry(0.022, 10, 8),
  // shoes
  // high-heel pump: slim pointed shoe, foot arched, thin stiletto at the back
  pump: () =>
    loftFwd([
      [-0.072, 0.01, 0.01, 0.012],
      [-0.066, 0.03, 0.026, 0.008],
      [-0.04, 0.04, 0.027, -0.002],
      [0.0, 0.044, 0.024, -0.026],
      [0.045, 0.045, 0.021, -0.046],
      [0.09, 0.038, 0.017, -0.054],
      [0.125, 0.022, 0.012, -0.058],
      [0.142, 0.005, 0.005, -0.059],
    ]),
  stiletto: () => {
    const g = new THREE.CylinderGeometry(0.013, 0.006, 0.05, 12);
    return g;
  },
  // chunky cartoon sneaker (high-top)
  sneakerBody: () =>
    loftFwd([
      [-0.078, 0.02, 0.02, 0.005],
      [-0.07, 0.05, 0.052, 0.003],
      [-0.04, 0.063, 0.062, -0.004],
      [0.02, 0.065, 0.05, -0.02],
      [0.07, 0.063, 0.041, -0.029],
      [0.11, 0.056, 0.035, -0.034],
      [0.14, 0.036, 0.026, -0.038],
      [0.156, 0.01, 0.01, -0.04],
    ]),
  toeCap: () => new THREE.SphereGeometry(0.062, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
  sneakerSole: () =>
    loftFwd([
      [-0.084, 0.03, 0.012, 0],
      [-0.078, 0.058, 0.017, 0],
      [-0.04, 0.071, 0.018, 0],
      [0.03, 0.073, 0.018, 0],
      [0.11, 0.066, 0.018, 0],
      [0.15, 0.046, 0.017, 0],
      [0.166, 0.02, 0.012, 0],
    ]),
  soleLine: () =>
    loftFwd([
      [-0.085, 0.032, 0.003, 0],
      [-0.079, 0.06, 0.004, 0],
      [-0.04, 0.073, 0.004, 0],
      [0.03, 0.075, 0.004, 0],
      [0.11, 0.068, 0.004, 0],
      [0.15, 0.048, 0.004, 0],
      [0.167, 0.022, 0.003, 0],
    ]),
  collarRing: () => new THREE.TorusGeometry(0.056, 0.016, 10, 28),
  tongue: () => new RoundedBoxGeometry(0.058, 0.06, 0.022, 2, 0.01),
  lace: () => new THREE.CapsuleGeometry(0.0085, 0.05, 4, 8),
  shoe: () => {
    const g = new THREE.CapsuleGeometry(0.052, 0.12, 6, 12);
    g.rotateX(Math.PI / 2);
    g.scale(1, 0.75, 1);
    return g;
  },
  // facial hair
  tache: () => new THREE.CapsuleGeometry(0.0105, 0.032, 6, 10),
  goatee: () => new THREE.SphereGeometry(0.03, 16, 12),
  // a band over the jaw and chin, below the mouth (front half of the head)
  beardBand: () => new THREE.SphereGeometry(HEAD_R + 0.006, 36, 12, Math.PI * 1.5 - 1.45, 2.9, 1.93, 0.72),
  // upper lip (only for stubble)
  lipBand: () => new THREE.SphereGeometry(HEAD_R + 0.004, 20, 4, Math.PI * 1.5 - 0.3, 0.6, 1.76, 0.08),
  quiff: () => new THREE.SphereGeometry(0.1, 24, 16),
  // hats
  nonla: () => cone(0.004, 0.345, 0.17, 56, true),
  fedoraCrown: () => new THREE.CylinderGeometry(0.135, 0.163, 0.11, 32),
  fedoraBrim: () => new THREE.CylinderGeometry(0.28, 0.28, 0.012, 44),
  fedoraBand: () => new THREE.CylinderGeometry(0.157, 0.162, 0.026, 32, 1, true),
  capDome: () => new THREE.SphereGeometry(0.19, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
  capVisor: () => new THREE.CylinderGeometry(0.15, 0.15, 0.012, 32, 1, false, Math.PI / 2, Math.PI),
  beret: () => new THREE.SphereGeometry(0.205, 32, 16),
  santa: () => cone(0.0, 0.176, 0.3, 32),
  furRing: () => new THREE.TorusGeometry(0.176, 0.038, 12, 36),
  pompom: () => new THREE.SphereGeometry(0.045, 14, 10),
  party: () => cone(0.0, 0.085, 0.2, 24),
  // hair
  hairCap: () => new THREE.SphereGeometry(HEAD_R + 0.014, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
  fringe: () => new THREE.SphereGeometry(HEAD_R + 0.02, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.42),
  lock: () => new THREE.CapsuleGeometry(0.048, 0.24, 6, 12),
  back: () => new THREE.CapsuleGeometry(0.16, 0.2, 8, 18),
  bun: () => new THREE.SphereGeometry(0.085, 18, 14),
  tail: () => new THREE.CapsuleGeometry(0.052, 0.22, 6, 12),
  curl: () => new THREE.SphereGeometry(0.078, 14, 12),
  sideburn: () => new THREE.CapsuleGeometry(0.025, 0.05, 4, 8),
};

/* ================================================================== */
/*  Parts                                                             */
/* ================================================================== */
export type MatKey = "skin" | "cloth" | "clothDS" | "dots" | "hair" | "stubble" | "glossy" | "gold" | "straw" | "stripes" | `hairfx${number}` | `face_${Face}`;
export type Part = {
  geo: string;
  mat: MatKey;
  bone: Bone;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
  color: string;
  /** only shown in this posture (e.g. a skirt drapes over the lap when seated) */
  when?: "seated" | "standing";
};

export type CharacterSpec = {
  title: Title;
  avatar: Avatar;
  outfitColor?: string;
  outfitOverride?: Outfit | "pilot";
  /** extra styling for special characters (e.g. the guest presenter) */
  look?: { shirt?: string; tie?: string; tieDots?: boolean; pin?: boolean };
};

const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l * k)));
  return `#${c.getHexString()}`;
};
const isLight = (hex: string) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }).l > 0.62;
const add = (a: [number, number, number], b: [number, number, number]): [number, number, number] => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export function characterParts(spec: CharacterSpec): Part[] {
  const { title, avatar: a } = spec;
  const outfit = spec.outfitOverride ?? a.outfit;
  const skin = SKIN_TONES[a.skin];
  const hairRaw = HAIR_COLORS[a.hairColor] ?? HAIR_COLORS[0];
  const fx = hairRaw.startsWith("grad:");
  const hair = fx ? "#ffffff" : hairRaw;
  const hairMat: MatKey = fx ? `hairfx${a.hairColor}` : "hair";
  const oc = spec.outfitColor ?? OUTFIT_COLORS[a.color];
  const female = title === "Ms";
  const torso = female && outfit !== "suit" && outfit !== "shirt" && outfit !== "pilot" ? "torsoF" : "torsoM";
  const front = torso === "torsoM" ? -0.128 : -0.122;
  const P: Part[] = [];
  const add1 = (p: Part) => P.push(p);
  const sides = [
    { s: -1, sh: "shL", el: "elL", hand: "handL", hip: "hipL", knee: "kneeL", ankle: "ankleL" },
    { s: 1, sh: "shR", el: "elR", hand: "handR", hip: "hipR", knee: "kneeR", ankle: "ankleR" },
  ] as const;

  /* ---------- body ---------- */
  add1({ geo: "head", mat: "skin", bone: "head", pos: H, scale: HEAD_SCALE, color: skin });
  add1({ geo: "face", mat: `face_${a.face}`, bone: "head", pos: H, scale: HEAD_SCALE, color: "#ffffff" });
  add1({ geo: "nose", mat: "skin", bone: "head", pos: add(H, [0, -0.028, -0.158]), scale: [1.05, 0.8, 0.9], color: shade(skin, 0.97) });
  for (const s of [-1, 1]) add1({ geo: "ear", mat: "skin", bone: "head", pos: add(H, [s * 0.163, -0.008, 0.012]), scale: [0.55, 1, 0.8], color: skin });
  add1({ geo: "neck", mat: "skin", bone: "neck", pos: [0, 0.01, 0], color: skin });
  for (const sd of sides) {
    add1({ geo: "hand", mat: "skin", bone: sd.hand, pos: [0, -0.03, 0], scale: [0.85, 1.1, 0.8], color: skin });
    add1({ geo: "thumb", mat: "skin", bone: sd.hand, pos: [-sd.s * 0.035, -0.005, -0.025], color: skin });
  }

  /* ---------- outfit modules ---------- */
  let top = oc,
    sleeves: "long" | "short" | "none" = "long",
    legs: "trousers" | "skin" | "white" = "trousers",
    trouser = oc,
    cuffs = false;
  if (outfit === "suit") cuffs = true;
  if (outfit === "blazer") {
    cuffs = true;
    trouser = isLight(oc) ? "#2b2b30" : "#1e1e24";
    if (female && a.shoes === "heels") legs = "skin"; // blazer with a pencil skirt
  }
  if (outfit === "shirt") {
    sleeves = "short";
    trouser = "#35517a";
  }
  if (outfit === "dress") {
    sleeves = "short";
    legs = "skin";
  }
  if (outfit === "aodai") legs = "white";
  if (outfit === "pilot") {
    top = "#f7f8fa";
    sleeves = "short";
    trouser = "#1b2338";
  }

  add1({ geo: torso, mat: "cloth", bone: "spine", color: top });
  // shoulders: sleeves
  for (const sd of sides) {
    if (sleeves === "long") {
      add1({ geo: "sleeveUpper", mat: "cloth", bone: sd.sh, color: top });
      add1({ geo: "sleeveLower", mat: "cloth", bone: sd.el, color: top });
      if (cuffs) add1({ geo: "cuff", mat: "cloth", bone: sd.hand, pos: [0, 0.03, 0], color: "#f5f5f2" });
    } else {
      add1({ geo: "sleeveShort", mat: "cloth", bone: sd.sh, color: top });
      add1({ geo: "armUpper", mat: "skin", bone: sd.sh, color: skin });
      add1({ geo: "armLower", mat: "skin", bone: sd.el, color: skin });
    }
    // legs
    if (legs === "trousers" || legs === "white") {
      const c = legs === "white" ? "#f6f4ee" : trouser;
      // under an áo dài the thighs are hidden by the front flap when seated
      add1({ geo: "trouserUpper", mat: "cloth", bone: sd.hip, color: c, when: outfit === "aodai" ? "standing" : undefined });
      add1({ geo: "trouserLower", mat: "cloth", bone: sd.knee, color: c });
    } else {
      add1({ geo: "legUpper", mat: "skin", bone: sd.hip, color: skin });
      add1({ geo: "legLower", mat: "skin", bone: sd.knee, color: skin });
    }
    // shoes
    shoeParts(add1, sd.ankle, outfit === "pilot" ? "shoes" : a.shoes, outfit === "pilot" ? "#17120f" : SHOE_COLORS[a.shoeColor] ?? "#151515");
  }

  switch (outfit) {
    case "suit":
    case "blazer": {
      const shirt = spec.look?.shirt ?? (outfit === "blazer" && !isLight(oc) ? "#f7f7f4" : outfit === "blazer" ? "#2a2a2e" : "#f7f7f4");
      add1({ geo: "vee", mat: "cloth", bone: "spine", pos: [0, 0, front - 0.004], color: shirt });
      add1({ geo: "collar", mat: "cloth", bone: "spine", pos: [0, 0.43, 0], color: shirt });
      for (const s of [-1, 1]) add1({ geo: "lapel", mat: "cloth", bone: "spine", pos: [s * 0.046, 0.31, front - 0.007], rot: [0, 0, s * 0.36], color: shade(oc, 0.72) });
      if (outfit === "suit") {
        const tie = spec.look?.tie ?? (isLight(oc) ? "#1f2a44" : pickTie(a));
        const tieMat: MatKey = spec.look?.tieDots ? "dots" : "cloth";
        add1({ geo: "tie", mat: tieMat, bone: "spine", pos: [0, 0, front - 0.016], color: spec.look?.tieDots ? "#ffffff" : tie });
        add1({ geo: "knot", mat: tieMat, bone: "spine", pos: [0, 0.4, front - 0.012], scale: [1, 0.8, 0.6], color: spec.look?.tieDots ? "#ffffff" : tie });
      }
      // lapel pin on the left lapel (the character's left is -X)
      if (spec.look?.pin) add1({ geo: "button", mat: "gold", bone: "spine", pos: [-0.078, 0.27, front - 0.02], scale: [0.9, 0.9, 0.5], color: "#c8ccd2" });
      for (const y of [0.15, 0.08]) add1({ geo: "button", mat: "glossy", bone: "spine", pos: [0, y, front - 0.004], color: "#151515" });
      if (outfit === "blazer") {
        // tailored skirt for blazer + skirt look when wearing heels
        if (a.shoes === "heels" && female) skirtParts(add1, trouser);
      }
      break;
    }
    case "shirt":
      add1({ geo: "collar", mat: "cloth", bone: "spine", pos: [0, 0.43, 0], color: shade(oc, 0.94) });
      for (const y of [0.33, 0.25, 0.17, 0.09]) add1({ geo: "button", mat: "cloth", bone: "spine", pos: [0, y, front - 0.002], color: shade(oc, 0.8) });
      break;
    case "dress":
      skirtParts(add1, oc);
      add1({ geo: "collar", mat: "cloth", bone: "spine", pos: [0, 0.425, 0], scale: [1.05, 0.6, 1.05], color: shade(oc, 0.85) });
      break;
    case "aodai":
      add1({ geo: "collar", mat: "cloth", bone: "spine", pos: [0, 0.44, 0], scale: [1, 1.2, 1], color: shade(oc, 0.86) });
      // standing: front and back flaps wrap the legs
      add1({ geo: "aoUpper", mat: "clothDS", bone: "skirt", color: oc, when: "standing" });
      add1({ geo: "aoUpper", mat: "clothDS", bone: "skirt", rot: [0, Math.PI, 0], color: oc, when: "standing" });
      add1({ geo: "aoLower", mat: "clothDS", bone: "skirt2", color: oc, when: "standing" });
      add1({ geo: "aoLower", mat: "clothDS", bone: "skirt2", rot: [0, Math.PI, 0], color: oc, when: "standing" });
      // seated: the front flap lies over the lap and falls from the knees
      add1({ geo: "hips", mat: "cloth", bone: "skirt", pos: [0, 0.01, 0.03], scale: [1.0, 0.55, 0.7], color: oc, when: "seated" });
      add1({ geo: "aoLap", mat: "cloth", bone: "skirt", color: oc, when: "seated" });
      add1({ geo: "aoShin", mat: "clothDS", bone: "skirt2", color: oc, when: "seated" });
      break;
    case "pilot":
      add1({ geo: "collar", mat: "cloth", bone: "spine", pos: [0, 0.43, 0], color: "#ffffff" });
      add1({ geo: "tie", mat: "cloth", bone: "spine", pos: [0, 0, front - 0.006], color: "#111318" });
      add1({ geo: "knot", mat: "cloth", bone: "spine", pos: [0, 0.4, front - 0.006], scale: [1, 0.8, 0.6], color: "#111318" });
      for (const s of [-1, 1]) add1({ geo: "epaulette", mat: "gold", bone: "spine", pos: [s * 0.13, 0.418, 0], rot: [0, 0, s * 0.15], color: "#d4a640" });
      add1({ geo: "hat", mat: "cloth", bone: "head", pos: add(H, [0, 0.155, 0.01]), color: "#1b2338" });
      add1({ geo: "brim", mat: "glossy", bone: "head", pos: add(H, [0, 0.115, -0.06]), rot: [0.12, 0, 0], scale: [1, 1, 0.75], color: "#0d0f14" });
      add1({ geo: "hatBand", mat: "gold", bone: "head", pos: add(H, [0, 0.125, 0.01]), color: "#d4a640" });
      add1({ geo: "badge", mat: "gold", bone: "head", pos: add(H, [0, 0.165, -0.158]), scale: [1.3, 1, 0.5], color: "#e3b54c" });
      break;
  }

  /* ---------- hair ---------- */
  const cap = (tilt: number) => add1({ geo: "hairCap", mat: hairMat, bone: "head", pos: add(H, [0, 0.008, 0.012]), rot: [tilt, 0, 0], color: hair });
  // side-swept fringe: a second cap tilted forward and rolled to one side
  const fringe = (side: number) => add1({ geo: "fringe", mat: hairMat, bone: "head", pos: add(H, [0, 0.01, -0.002]), rot: [-0.1, 0, side * 0.3], color: hair });
  const hat = outfit === "pilot" ? "none" : a.hat ?? "none";
  const hatOn = outfit === "pilot" || (hat !== "none" && hat !== "party");
  switch (a.hair) {
    case "short":
      cap(0.42);
      if (!hatOn) fringe(1);
      for (const s of [-1, 1]) add1({ geo: "sideburn", mat: hairMat, bone: "head", pos: add(H, [s * 0.162, 0.03, -0.01]), color: hair });
      break;
    case "sidepart":
      // short back and sides, forehead showing, volume swept to one side with a parting
      cap(0.5);
      if (!hatOn) {
        add1({ geo: "quiff", mat: hairMat, bone: "head", pos: add(H, [0.028, 0.142, -0.07]), rot: [0.5, 0.15, -0.3], scale: [1.35, 0.5, 0.95], color: hair });
        add1({ geo: "quiff", mat: hairMat, bone: "head", pos: add(H, [-0.07, 0.12, -0.055]), rot: [0.4, 0, 0.5], scale: [0.85, 0.42, 0.8], color: hair });
      }
      for (const s of [-1, 1]) add1({ geo: "sideburn", mat: hairMat, bone: "head", pos: add(H, [s * 0.162, 0.03, -0.01]), color: hair });
      break;
    case "long":
      cap(0.38);
      if (!hatOn) fringe(-1);
      add1({ geo: "back", mat: hairMat, bone: "head", pos: add(H, [0, -0.1, 0.075]), scale: [1.06, 1, 0.62], color: hair });
      for (const s of [-1, 1]) add1({ geo: "lock", mat: hairMat, bone: "head", pos: add(H, [s * 0.155, -0.11, -0.015]), rot: [0, 0, s * 0.08], color: hair });
      break;
    case "bun":
      cap(0.4);
      if (!hatOn) {
        fringe(1);
        add1({ geo: "bun", mat: hairMat, bone: "head", pos: add(H, [0, 0.13, 0.12]), color: hair });
      }
      break;
    case "ponytail":
      cap(0.4);
      if (!hatOn) {
        fringe(-1);
        add1({ geo: "bun", mat: hairMat, bone: "head", pos: add(H, [0, 0.15, 0.1]), scale: [0.55, 0.55, 0.55], color: hair });
      }
      add1({ geo: "tail", mat: hairMat, bone: "head", pos: add(H, [0, 0.03, 0.2]), rot: [0.45, 0, 0], color: hair });
      break;
    case "curly": {
      cap(0.4);
      const pts: [number, number, number][] = [
        [0, 0.15, 0.03], [0.1, 0.12, 0.0], [-0.1, 0.12, 0.0], [0.13, 0.05, 0.07], [-0.13, 0.05, 0.07], [0.06, 0.11, 0.11], [-0.06, 0.11, 0.11], [0, 0.04, 0.15], [0.07, 0.15, -0.07], [-0.07, 0.15, -0.07],
      ];
      for (const p of pts) if (!hatOn || p[1] < 0.1) add1({ geo: "curl", mat: hairMat, bone: "head", pos: add(H, p), color: hair });
      break;
    }
    case "bald":
      break;
  }

  /* ---------- beard / moustache (same colour as the hair) ---------- */
  beardParts(add1, a.beard ?? "none", hairMat, hair, fx ? hairRaw.slice(5).split(",")[0] : hair);

  /* ---------- hats ---------- */
  hatParts(add1, hat, oc);
  return P;
}

/** Shoes are their own module, attached to the ankle bone (ankle at y 0, floor at about y -0.072) */
function shoeParts(add1: (p: Part) => void, ankle: Bone, kind: Avatar["shoes"], color: string) {
  if (kind === "heels") {
    add1({ geo: "pump", mat: "glossy", bone: ankle, pos: [0, -0.005, -0.012], color });
    add1({ geo: "stiletto", mat: "glossy", bone: ankle, pos: [0, -0.047, 0.05], rot: [-0.12, 0, 0], color });
  } else if (kind === "sneakers") {
    // chunky cartoon high-tops, a bit bigger than life
    const k = 1.16;
    const S = (p: Part): Part => ({ ...p, pos: p.pos?.map((v) => v * k) as [number, number, number], scale: (p.scale ?? [1, 1, 1]).map((v) => v * k) as [number, number, number] });
    const lift = 0.012; // keep the bigger sole on the floor
    add1(S({ geo: "sneakerBody", mat: "cloth", bone: ankle, pos: [0, lift, -0.012], color }));
    add1(S({ geo: "toeCap", mat: "cloth", bone: ankle, pos: [0, -0.04 + lift, -0.118], scale: [1.08, 0.74, 1.12], rot: [-Math.PI / 2 + 0.25, 0, 0], color: "#f7f7f4" }));
    add1(S({ geo: "sneakerSole", mat: "cloth", bone: ankle, pos: [0, -0.06 + lift, -0.012], color: "#f7f7f4" }));
    add1(S({ geo: "soleLine", mat: "cloth", bone: ankle, pos: [0, -0.052 + lift, -0.012], color }));
    add1(S({ geo: "collarRing", mat: "cloth", bone: ankle, pos: [0, 0.056 + lift, -0.008], rot: [Math.PI / 2, 0, 0], color: "#7a5c4b" }));
    add1(S({ geo: "tongue", mat: "cloth", bone: ankle, pos: [0, 0.06 + lift, -0.055], rot: [-0.35, 0, 0], color: "#4fc9c0" }));
    for (const [y, z] of [[0.036, -0.05], [0.022, -0.075], [0.01, -0.098]] as const)
      add1(S({ geo: "lace", mat: "cloth", bone: ankle, pos: [0, y + lift, z - 0.012], rot: [0.5, 0, Math.PI / 2], color: "#ffffff" }));
  } else {
    add1({ geo: "shoe", mat: "glossy", bone: ankle, pos: [0, -0.035, -0.055], color });
  }
}

/**
 * Facial hair on the head bone. Face landmarks (head centre H, radius 0.17, facing -Z):
 * nose at y -0.028, mouth at about y -0.048, chin at about y -0.09.
 */
function beardParts(add1: (p: Part) => void, beard: string, mat: MatKey, color: string, flat: string) {
  const tache = (wide: boolean) => {
    for (const s of [-1, 1]) {
      add1({ geo: "tache", mat, bone: "head", pos: add(H, [s * 0.021, -0.043, -0.163]), rot: [0, s * -0.14, s * -(Math.PI / 2 - 0.42)], scale: wide ? [1.1, 1.15, 1] : [1, 1, 1], color });
      if (wide)
        // curled-up handlebar tips
        add1({ geo: "tache", mat, bone: "head", pos: add(H, [s * 0.052, -0.034, -0.152]), rot: [0, s * -0.35, s * 0.35], scale: [0.75, 0.55, 0.75], color });
    }
  };
  switch (beard) {
    case "stubble":
      add1({ geo: "beardBand", mat: "stubble", bone: "head", pos: H, scale: HEAD_SCALE, color: flat });
      add1({ geo: "lipBand", mat: "stubble", bone: "head", pos: H, scale: HEAD_SCALE, color: flat });
      break;
    case "mustache":
      tache(false);
      break;
    case "handlebar":
      tache(true);
      break;
    case "goatee":
      tache(false);
      add1({ geo: "goatee", mat, bone: "head", pos: add(H, [0, -0.1, -0.138]), rot: [0.35, 0, 0], scale: [1, 1.25, 0.65], color });
      break;
    case "full":
      tache(false);
      add1({ geo: "beardBand", mat, bone: "head", pos: H, scale: [HEAD_SCALE[0] * 1.06, HEAD_SCALE[1] * 1.02, HEAD_SCALE[2] * 1.06], color });
      add1({ geo: "goatee", mat, bone: "head", pos: add(H, [0, -0.108, -0.128]), rot: [0.5, 0, 0], scale: [2.1, 1.35, 1.0], color });
      break;
  }
}

/** Hats (on the head bone). The pilot's cap is part of the pilot outfit. */
function hatParts(add1: (p: Part) => void, hat: string, oc: string) {
  switch (hat) {
    case "nonla": // Vietnamese conical hat
      add1({ geo: "nonla", mat: "straw", bone: "head", pos: add(H, [0, 0.045, 0.005]), rot: [0.06, 0, 0], color: "#efdca6" });
      break;
    case "fedora":
      add1({ geo: "fedoraCrown", mat: "cloth", bone: "head", pos: add(H, [0, 0.165, 0.008]), color: "#3d352f" });
      add1({ geo: "fedoraBrim", mat: "cloth", bone: "head", pos: add(H, [0, 0.112, 0.008]), rot: [0.06, 0, 0], color: "#3d352f" });
      add1({ geo: "fedoraBand", mat: "cloth", bone: "head", pos: add(H, [0, 0.13, 0.008]), color: "#141414" });
      break;
    case "cap":
      add1({ geo: "capDome", mat: "cloth", bone: "head", pos: add(H, [0, 0.03, 0.008]), rot: [-0.12, 0, 0], scale: [1, 0.92, 1.02], color: oc });
      add1({ geo: "capVisor", mat: "cloth", bone: "head", pos: add(H, [0, 0.055, -0.12]), rot: [0.18, 0, 0], scale: [0.95, 1, 1.1], color: shade(oc, 0.75) });
      add1({ geo: "button", mat: "cloth", bone: "head", pos: add(H, [0, 0.205, 0.02]), scale: [1.4, 0.8, 1.4], color: shade(oc, 0.75) });
      break;
    case "beret":
      add1({ geo: "beret", mat: "cloth", bone: "head", pos: add(H, [0.025, 0.155, 0.015]), rot: [0, 0, -0.22], scale: [1, 0.34, 1], color: "#b3202a" });
      add1({ geo: "button", mat: "cloth", bone: "head", pos: add(H, [0.04, 0.228, 0.015]), color: "#8c1820" });
      break;
    case "santa": {
      const tilt = 0.38;
      add1({ geo: "santa", mat: "cloth", bone: "head", pos: add(H, [0, 0.13, 0.015]), rot: [tilt, 0, 0], color: "#d01f2a" });
      add1({ geo: "furRing", mat: "cloth", bone: "head", pos: add(H, [0, 0.13, 0.015]), rot: [Math.PI / 2 + tilt, 0, 0], color: "#fbfbf8" });
      add1({ geo: "pompom", mat: "cloth", bone: "head", pos: add(H, [0, 0.13 + 0.3 * Math.cos(tilt), 0.015 + 0.3 * Math.sin(tilt)]), color: "#fbfbf8" });
      break;
    }
    case "party": {
      const tilt = -0.32;
      add1({ geo: "party", mat: "stripes", bone: "head", pos: add(H, [0.06, 0.15, -0.01]), rot: [0, 0, tilt], color: "#ffffff" });
      add1({ geo: "pompom", mat: "cloth", bone: "head", pos: add(H, [0.06 - 0.2 * Math.sin(tilt), 0.15 + 0.2 * Math.cos(tilt), -0.01]), scale: [0.8, 0.8, 0.8], color: "#e2334a" });
      break;
    }
  }
}

/** A skirt: a flared cone when standing, a drape over the lap when seated */
function skirtParts(add1: (p: Part) => void, color: string) {
  add1({ geo: "skirt", mat: "clothDS", bone: "skirt", color, when: "standing" });
  add1({ geo: "hips", mat: "cloth", bone: "skirt", pos: [0, 0.0, 0.035], scale: [0.97, 0.5, 0.64], color, when: "seated" });
  add1({ geo: "lapSkirt", mat: "cloth", bone: "skirt", color, when: "seated" });
  add1({ geo: "shinSkirt", mat: "cloth", bone: "skirt2", color, when: "seated" });
  add1({ geo: "kneeWrap", mat: "cloth", bone: "skirt2", pos: [0, 0.035, 0.0], scale: [0.188, 0.085, 0.1], color, when: "seated" });
}

function pickTie(a: Avatar) {
  return ["#c0392b", "#d4a640", "#e67e22", "#2a6f97", "#7a1f3d"][(a.skin + a.color + a.hairColor) % 5];
}

/* ================================================================== */
/*  Materials                                                         */
/* ================================================================== */
const matCache = new Map<string, THREE.Material>();
export function material(key: MatKey): THREE.Material {
  let m = matCache.get(key);
  if (m) return m;
  if (key.startsWith("face_"))
    m = new THREE.MeshStandardMaterial({
      map: faceTexture(key.slice(5) as Face),
      transparent: true,
      alphaTest: 0.04,
      roughness: 0.35,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  else if (key === "skin") m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color("#ffb59a") });
  else if (key === "hair") m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.35 });
  else if (key === "glossy") m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 });
  else if (key === "gold") m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.25, metalness: 0.9 });
  else if (key === "dots") m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", map: dotsTexture(), roughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color("#ffffff") });
  else if (key === "stubble")
    m = new THREE.MeshStandardMaterial({ color: "#ffffff", map: stubbleTexture(), transparent: true, opacity: 0.6, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  else if (key === "straw") m = new THREE.MeshStandardMaterial({ color: "#ffffff", map: strawTexture(), roughness: 0.75, side: THREE.DoubleSide });
  else if (key === "stripes") m = new THREE.MeshStandardMaterial({ color: "#ffffff", map: stripeTexture(), roughness: 0.4, metalness: 0.2 });
  else if (key.startsWith("hairfx")) {
    const spec = HAIR_COLORS[Number(key.slice(6))] ?? "grad:#888,#888";
    m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", map: gradientTexture(spec.slice(5).split(",")), roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.35 });
  } else if (key === "clothDS")
    m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.78, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color("#ffffff"), side: THREE.DoubleSide });
  else m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.78, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color("#ffffff") });
  matCache.set(key, m);
  return m;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** navy silk with small white polka dots (ties) */
function dotsTexture() {
  const t = canvasTex(64, 64, (g) => {
    g.fillStyle = "#18223f";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#eef1f6";
    for (const [x, y] of [[16, 16], [48, 48]]) {
      g.beginPath();
      g.arc(x, y, 6, 0, Math.PI * 2);
      g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(26, 26); // the tie's UVs are in metres
  return t;
}
/** short stubble: fine dots */
function stubbleTexture() {
  return canvasTex(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    let seed = 12345;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`;
      g.beginPath();
      g.arc(rnd() * 128, rnd() * 128, 0.6 + rnd() * 0.5, 0, Math.PI * 2);
      g.fill();
    }
  });
}
/** woven palm leaf for the nón lá: concentric rings (v runs from the rim to the tip) + fine ribs */
function strawTexture() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = "#f1e2b6";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 16; i++) {
      const y = 8 + i * 15.5;
      g.fillStyle = "rgba(160,120,60,.38)";
      g.fillRect(0, y, 256, 2.2);
      g.fillStyle = "rgba(255,255,240,.45)";
      g.fillRect(0, y + 3, 256, 1.5);
    }
    g.strokeStyle = "rgba(150,115,60,.16)";
    for (let x = 0; x < 256; x += 5) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
  });
}
function stripeTexture() {
  return canvasTex(128, 128, (g) => {
    const cols = ["#f2c230", "#2fb3c9", "#e2334a", "#7b5cff"];
    for (let i = 0; i < 8; i++) {
      g.fillStyle = cols[i % 4];
      g.fillRect(0, i * 16, 128, 16);
    }
    g.fillStyle = "rgba(255,255,255,.9)";
    for (let i = 0; i < 24; i++) {
      g.beginPath();
      g.arc((i * 37) % 128, (i * 53) % 128, 3, 0, Math.PI * 2);
      g.fill();
    }
  });
}
/** ombré hair: first colour at the roots (top), last at the tips */
function gradientTexture(cols: string[]) {
  return canvasTex(8, 256, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 256);
    cols.forEach((c, i) => grd.addColorStop(i / Math.max(1, cols.length - 1), c));
    g.fillStyle = grd;
    g.fillRect(0, 0, 8, 256);
  });
}

const geoCache = new Map<string, THREE.BufferGeometry>();
export function geometry(key: string) {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = GEO[key]()));
  return g;
}

/* ================================================================== */
/*  Part matrices                                                     */
/* ================================================================== */
const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3();
export function localMatrix(p: Part, out = new THREE.Matrix4()) {
  _p.set(...(p.pos ?? [0, 0, 0]));
  _e.set(...(p.rot ?? [0, 0, 0]));
  _q.setFromEuler(_e);
  _s.set(...(p.scale ?? [1, 1, 1]));
  return out.compose(_p, _q, _s);
}
export function partWorld(p: Part, sk: Skeleton, out = new THREE.Matrix4()) {
  return out.multiplyMatrices(sk.bones[p.bone].matrixWorld, localMatrix(p, _m));
}

/**
 * A seated passenger asking to be picked: waving, clapping, cheering or "me! me!" with a raised hand.
 * k (0..1) blends from the calm seated pose; seed gives each person their own gesture and rhythm.
 */
export function partyPose(base: Pose, seed: number, t: number, k: number): Pose {
  if (k <= 0) return base;
  const kind = (seed >>> 3) % 5;
  const ph = ((seed >>> 8) % 628) / 100; // own phase
  const sp = 0.85 + ((seed >>> 13) % 30) / 100; // own tempo
  const w = t * sp;
  let shL = base.shL,
    shR = base.shR,
    outL = base.shOutL,
    outR = base.shOutR,
    elL = base.elL,
    elR = base.elR;
  const right = (seed >>> 5) % 2 === 0;
  switch (kind) {
    case 0: {
      // waving one hand high
      const a = { sh: 2.6, out: 0.35 + 0.28 * Math.sin(w * 9 + ph), el: 0.45 };
      if (right) [shR, outR, elR] = [a.sh, a.out, a.el];
      else [shL, outL, elL] = [a.sh, a.out, a.el];
      break;
    }
    case 1: {
      // clapping in front of the chest
      const c = Math.sin(w * 13 + ph);
      shL = shR = 1.05;
      elL = elR = 0.95;
      outL = outR = -0.18 + 0.2 * c;
      break;
    }
    case 2: {
      // both arms up, cheering
      shL = shR = 2.7;
      outL = 0.28 + 0.12 * Math.sin(w * 6 + ph);
      outR = 0.28 + 0.12 * Math.sin(w * 6 + ph + Math.PI);
      elL = elR = 0.2;
      break;
    }
    case 3: {
      // "me! me!": one arm straight up, pumping
      const a = { sh: 2.95, out: 0.08, el: 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(w * 11 + ph)) };
      if (right) [shR, outR, elR] = [a.sh, a.out, a.el];
      else [shL, outL, elL] = [a.sh, a.out, a.el];
      break;
    }
    default: {
      // both hands waving overhead, opposite each other
      shL = shR = 2.5;
      outL = 0.3 + 0.3 * Math.sin(w * 7 + ph);
      outR = 0.3 + 0.3 * Math.sin(w * 7 + ph + Math.PI);
      elL = elR = 0.35;
    }
  }
  const L = (a: number, b: number) => a + (b - a) * k;
  return {
    ...base,
    shL: L(base.shL, shL),
    shR: L(base.shR, shR),
    shOutL: L(base.shOutL, outL),
    shOutR: L(base.shOutR, outR),
    elL: L(base.elL, elL),
    elR: L(base.elR, elR),
    // bopping to the music
    headRoll: base.headRoll + k * 0.13 * Math.sin(w * 6.3 + ph),
    headPitch: base.headPitch + k * 0.06 * Math.sin(w * 12.6 + ph),
  };
}

/** A little variety for seated passengers so the cabin looks alive */
export function seatedVariant(seed: number): Pose {
  const r = (k: number) => (((seed >>> k) & 255) / 255) * 2 - 1;
  const p = { ...SEATED };
  p.headYaw = r(1) * 0.25;
  p.headPitch = r(5) * 0.08;
  p.headRoll = r(9) * 0.08;
  if (((seed >>> 13) & 3) === 0) {
    // hands on the lap
    p.shL = p.shR = 0.5;
    p.shOutL = p.shOutR = -0.05;
    p.elL = p.elR = 0.95;
  }
  return p;
}

/* ================================================================== */
/*  Face textures (chibi style: big glossy eyes)                      */
/* ================================================================== */
const faceCache = new Map<Face, THREE.CanvasTexture>();
export function faceTexture(face: Face): THREE.CanvasTexture {
  const hit = faceCache.get(face);
  if (hit) return hit;
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.scale(2, 2);
  drawFace(g, face);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  faceCache.set(face, t);
  return t;
}

export function drawFace(g: CanvasRenderingContext2D, face: Face) {
  const INK = "#1d1411";
  const L = 82,
    R = 174,
    EY = 140,
    MY = 196;
  g.lineCap = "round";
  g.lineJoin = "round";
  const eye = (x: number, sx = 1, sy = 1) => {
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(x, EY, 15 * sx, 20 * sy, 0, 0, Math.PI * 2);
    g.fill();
    // glossy highlights like a vinyl toy
    g.fillStyle = "rgba(255,255,255,.95)";
    g.beginPath();
    g.ellipse(x + 5 * sx, EY - 8 * sy, 5.5 * sx, 6.5 * sy, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(x - 5 * sx, EY + 8 * sy, 2.6 * sx, 0, Math.PI * 2);
    g.fill();
  };
  const arcEye = (x: number, up: boolean) => {
    g.strokeStyle = INK;
    g.lineWidth = 6.5;
    g.beginPath();
    if (up) g.arc(x, EY + 8, 14, Math.PI * 1.12, Math.PI * 1.88);
    else g.arc(x, EY - 6, 14, Math.PI * 0.12, Math.PI * 0.88);
    g.stroke();
  };
  const brow = (x: number, dy: number, tilt: number, side: number) => {
    g.strokeStyle = "#3a2418";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x - 15, EY - 34 + dy + tilt * side);
    g.quadraticCurveTo(x, EY - 40 + dy, x + 15, EY - 34 + dy - tilt * side);
    g.stroke();
  };
  const cheeks = (a = 0.4) => {
    for (const x of [L - 16, R + 16]) {
      const grd = g.createRadialGradient(x, EY + 34, 2, x, EY + 34, 22);
      grd.addColorStop(0, `rgba(245,120,130,${a})`);
      grd.addColorStop(1, "rgba(245,120,130,0)");
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(x, EY + 34, 24, 15, 0, 0, Math.PI * 2);
      g.fill();
    }
  };
  const smile = (w = 20, depth = 10, open = false) => {
    if (open) {
      g.fillStyle = "#7a2228";
      g.beginPath();
      g.moveTo(128 - w, MY - 6);
      g.quadraticCurveTo(128, MY - 6 + depth * 2.6, 128 + w, MY - 6);
      g.closePath();
      g.fill();
      g.fillStyle = "#f28a95";
      g.beginPath();
      g.ellipse(128, MY + depth * 0.9, w * 0.45, depth * 0.4, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fff";
      g.fillRect(128 - w * 0.75, MY - 6, w * 1.5, 5);
      return;
    }
    g.strokeStyle = "#5a2a22";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(128 - w, MY - 4);
    g.quadraticCurveTo(128, MY - 4 + depth * 2, 128 + w, MY - 4);
    g.stroke();
  };
  const heart = (x: number, y: number, s: number) => {
    g.fillStyle = "#e2334a";
    g.beginPath();
    g.moveTo(x, y + s * 0.9);
    g.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
    g.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.8)";
    g.beginPath();
    g.arc(x - s * 0.45, y - s * 0.2, s * 0.18, 0, Math.PI * 2);
    g.fill();
  };
  const star = (x: number, y: number, rOut: number) => {
    g.fillStyle = "#f2b705";
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? rOut * 0.45 : rOut;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    g.closePath();
    g.fill();
  };

  switch (face) {
    case "neutral":
      brow(L, 0, 0, -1);
      brow(R, 0, 0, 1);
      eye(L);
      eye(R);
      g.strokeStyle = "#5a2a22";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(116, MY);
      g.lineTo(140, MY);
      g.stroke();
      break;
    case "happy":
      brow(L, -2, 0, -1);
      brow(R, -2, 0, 1);
      eye(L);
      eye(R);
      cheeks();
      smile(22, 11);
      break;
    case "laughing":
      brow(L, -8, 0, -1);
      brow(R, -8, 0, 1);
      arcEye(L, true);
      arcEye(R, true);
      cheeks(0.5);
      smile(26, 14, true);
      break;
    case "shocked":
      brow(L, -12, -3, -1);
      brow(R, -12, -3, 1);
      for (const x of [L, R]) {
        g.fillStyle = "#fff";
        g.beginPath();
        g.ellipse(x, EY, 18, 22, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.stroke();
        g.fillStyle = INK;
        g.beginPath();
        g.arc(x, EY + 2, 7, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#5a1a1e";
      g.beginPath();
      g.ellipse(128, MY + 6, 12, 17, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(120,190,255,.95)";
      g.beginPath();
      g.moveTo(224, 92);
      g.quadraticCurveTo(238, 118, 224, 124);
      g.quadraticCurveTo(210, 118, 224, 92);
      g.fill();
      break;
    case "crying":
      brow(L, 2, 6, -1);
      brow(R, 2, 6, 1);
      arcEye(L, false);
      arcEye(R, false);
      g.fillStyle = "rgba(110,185,255,.95)";
      for (const x of [L, R]) {
        g.beginPath();
        g.moveTo(x - 7, EY + 4);
        g.quadraticCurveTo(x - 15, EY + 62, x - 2, EY + 82);
        g.quadraticCurveTo(x + 11, EY + 62, x + 7, EY + 4);
        g.fill();
      }
      g.strokeStyle = "#5a2a22";
      g.lineWidth = 5.5;
      g.beginPath();
      g.moveTo(108, MY + 12);
      g.quadraticCurveTo(128, MY - 10, 148, MY + 12);
      g.stroke();
      break;
    case "wink":
      brow(L, -2, 0, -1);
      brow(R, -6, 0, 1);
      eye(L);
      arcEye(R, true);
      cheeks();
      smile(22, 12);
      break;
    case "love":
      heart(L, EY, 19);
      heart(R, EY, 19);
      cheeks(0.55);
      smile(22, 12);
      break;
    case "cool": {
      g.fillStyle = "#111";
      for (const x of [L, R]) {
        g.beginPath();
        g.roundRect(x - 28, EY - 18, 56, 36, 12);
        g.fill();
      }
      g.fillRect(L + 24, EY - 10, R - L - 48, 7);
      g.fillStyle = "rgba(255,255,255,.55)";
      for (const x of [L, R]) {
        g.beginPath();
        g.moveTo(x - 20, EY - 10);
        g.lineTo(x - 9, EY - 10);
        g.lineTo(x - 20, EY + 6);
        g.fill();
      }
      g.strokeStyle = "#5a2a22";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(112, MY + 2);
      g.quadraticCurveTo(136, MY + 10, 150, MY - 6);
      g.stroke();
      break;
    }
    case "sleepy":
      brow(L, 0, 0, -1);
      brow(R, 0, 0, 1);
      for (const x of [L, R]) {
        g.strokeStyle = INK;
        g.lineWidth = 5.5;
        g.beginPath();
        g.arc(x, EY - 4, 13, Math.PI * 0.15, Math.PI * 0.85);
        g.stroke();
      }
      g.fillStyle = "#5a1a1e";
      g.beginPath();
      g.ellipse(128, MY + 4, 7, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#5b7fd6";
      g.font = "bold 30px Arial";
      g.fillText("z", 206, 78);
      g.font = "bold 20px Arial";
      g.fillText("z", 228, 54);
      break;
    case "starstruck":
      brow(L, -10, 0, -1);
      brow(R, -10, 0, 1);
      star(L, EY, 22);
      star(R, EY, 22);
      cheeks(0.45);
      smile(24, 13, true);
      break;
  }
}

export const ALL_FACES = FACES.map((f) => f.id);
