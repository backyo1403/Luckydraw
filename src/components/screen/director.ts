// Choreography for the presentation screen: attendant and camera positions over time.
//
//  0 – 10 s   camera tour down the aisle, showing every passenger
// 10 – 12.5   camera flies back to the front galley
// 12.5 – 17   the flight attendant steps out and shows the voucher
// 17 – 18.6   camera swings behind her
// 18.6 – ~39  she walks up and down the aisle at random (~20 s), with fake stops
// then        she turns to the winner (any seat), hands over the voucher, close-up + reveal
import * as THREE from "three";

export type Phase = "idle" | "flyin" | "cabin";
export type Director = { phase: Phase; t0: number; plan: CabinPlan | null; freeze?: number };

export const FLYIN_DURATION = 3.2;

// ---- cabin layout ----
export const PITCH = 1.0;
export const SEAT_X = [-1.86, -1.3, -0.74, 0.74, 1.3, 1.86];
export const FRONT_Z = -5.6; // front galley wall
export const PART_FRONT_Z = -4.62; // front bulkhead with the doorway
export const ATT_HIDDEN_Z = -5.05; // in the galley behind the bulkhead, out of sight during the tour
export const ATT_START_Z = -2.2;
export const STAND_DZ = 0.48;
export const rowZ = (row: number) => (row - 1) * PITCH;

export const T_TOUR = 10;
const T_FLYBACK = 12.5;
const T_STEP_OUT = 13.6;
const T_SHOW0 = 14.2;
const T_SHOW1 = 16.4;
const T_INTRO_END = 17;
const T_ORBIT_END = 18.6;
const WALK_TIME = 20;
const ORBIT_R = 1.8;

export type Segment = {
  t0: number;
  t1: number;
  z0: number;
  z1: number;
  kind: "walk" | "pause";
  /** heading at the start and end of the segment (0 = facing +Z / towards the back) */
  h0: number;
  h1: number;
  look: number;
};

export type CabinPlan = {
  rows: number;
  winnerRow: number;
  winnerCol: number;
  wx: number;
  wz: number;
  side: number;
  faceRot: number;
  segments: Segment[];
  tWalk: number;
  tArrive: number;
  /** ceremony: the winner stands up, walks to the aisle and stands next to the attendant */
  zc: number;
  aisleX: number;
  attX: number;
  tStand: number;
  tExit: number;
  tMeet: number;
  tHand0: number;
  tHand1: number;
  tReveal: number;
  tEnd: number;
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => {
  x = clamp01(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeSine = (x: number) => -(Math.cos(Math.PI * clamp01(x)) - 1) / 2;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const shortest = (from: number, to: number) => {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return from + d;
};

export function buildPlan(rows: number, winnerRow: number, winnerCol: number, rand: () => number = Math.random): CabinPlan {
  const wx = SEAT_X[winnerCol];
  const wz = rowZ(winnerRow);
  const side = wx < 0 ? -1 : 1;
  const segments: Segment[] = [];
  let t = T_ORBIT_END;
  let z = ATT_START_Z;
  let heading = 0;
  const SPEED = 1.15;

  const walkTo = (z1: number, speed = SPEED, extra = 0.5) => {
    const dir = z1 >= z ? 0 : Math.PI;
    const turn = Math.abs(shortest(heading, dir) - heading) > 0.1 ? 0.55 : 0;
    const h1 = shortest(heading, dir);
    if (turn) {
      segments.push({ t0: t, t1: t + turn, z0: z, z1: z, kind: "pause", h0: heading, h1, look: 0 });
      t += turn;
    }
    const dur = Math.abs(z1 - z) / speed + extra;
    segments.push({ t0: t, t1: t + dur, z0: z, z1, kind: "walk", h0: h1, h1, look: 0 });
    t += dur;
    z = z1;
    heading = h1;
  };
  const pause = (d: number, look: number) => {
    segments.push({ t0: t, t1: t + d, z0: z, z1: z, kind: "pause", h0: heading, h1: heading, look });
    t += d;
  };

  // random walk up and down the aisle for ~20 s
  const zMin = rowZ(1) - 0.2;
  const zMax = rowZ(rows) + 0.3;
  const finalZ = wz + STAND_DZ;
  const tEndWalk = T_ORBIT_END + WALK_TIME;
  let guard = 0;
  while (guard++ < 40) {
    const remaining = tEndWalk - t;
    const finalLeg = Math.abs(finalZ - z) / 0.85 + 1.4;
    if (remaining <= finalLeg + 1.5) break;
    // pick a row at least 2 rows away
    let target = z;
    for (let k = 0; k < 20; k++) {
      const r = 1 + Math.floor(rand() * rows);
      const zz = Math.min(zMax, Math.max(zMin, rowZ(r) + 0.1));
      if (Math.abs(zz - z) >= 2 * PITCH) {
        target = zz;
        break;
      }
    }
    if (target === z) break;
    const legTime = Math.abs(target - z) / SPEED + 0.5;
    if (t + legTime + 1 + Math.abs(finalZ - target) / 0.85 + 1.4 > tEndWalk + 3) break;
    walkTo(target);
    pause(0.7 + rand() * 0.8, (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 0.5));
  }
  // make sure the last leg is long enough to build suspense
  if (Math.abs(finalZ - z) < 2 * PITCH) {
    const away = finalZ + (finalZ - zMin > zMax - finalZ ? -3 : 3) * PITCH;
    walkTo(Math.min(zMax, Math.max(zMin, away)));
    pause(0.8, 0.6);
  }
  walkTo(finalZ, 0.8, 1.2);
  const tArrive = t;
  const faceRot = shortest(heading, Math.atan2(wx, wz - finalZ));
  const zc = wz - 0.44; // the leg-room line in front of the winner's seat
  const aisleX = side * 0.21;
  const attX = -side * 0.23;
  const tStand = tArrive + 1.3;
  const tExit = tStand + 0.9;
  const tMeet = tExit + 0.3 + Math.abs(wx - aisleX) / 0.75;
  const tHand0 = tMeet + 0.6;
  const tHand1 = tHand0 + 0.9;
  const tReveal = tHand1 + 0.1;
  return {
    rows, winnerRow, winnerCol, wx, wz, side, faceRot, segments, tWalk: T_ORBIT_END, tArrive,
    zc, aisleX, attX, tStand, tExit, tMeet, tHand0, tHand1, tReveal, tEnd: tReveal + 3,
  };
}

export type AttState = {
  x: number;
  z: number;
  rot: number;
  walking: number; // 0..1
  present: number; // 0..1 showing the voucher
  reach: number; // 0..1 handing the voucher over
  phase: number; // walk cycle phase
  visible: boolean;
};

export function attendantAt(p: CabinPlan, t: number): AttState {
  // stepping out of the galley
  if (t < T_ORBIT_END) {
    const k = easeSine((t - T_FLYBACK) / (T_STEP_OUT - T_FLYBACK));
    const z = lerp(ATT_HIDDEN_Z, ATT_START_Z, k);
    const walking = t > T_FLYBACK && t < T_STEP_OUT ? 1 : 0;
    const present = t > T_SHOW0 ? Math.min(ease((t - T_SHOW0) / 0.8), 1 - ease((t - T_SHOW1) / 0.6)) : 0;
    return { x: 0, z, rot: 0, walking, present, reach: 0, phase: (z - ATT_HIDDEN_Z) * 3.4, visible: t > T_TOUR };
  }
  let z = ATT_START_Z,
    rot = 0,
    walking = 0,
    present = 0;
  for (const s of p.segments) {
    if (t < s.t0) break;
    const k = clamp01((t - s.t0) / (s.t1 - s.t0));
    if (s.kind === "walk") {
      z = lerp(s.z0, s.z1, easeSine(k));
      rot = s.h1;
      if (k < 1) walking = Math.min(1, Math.min(k, 1 - k) * 6);
    } else {
      z = s.z0;
      rot = lerp(s.h0, s.h1, ease(k)) + (k < 1 ? s.look * Math.sin(Math.PI * k) : 0);
      if (s.look && k < 1) present = 0.5 * Math.sin(Math.PI * k);
    }
  }
  let x = 0;
  let reach = 0;
  let phase = totalDistance(p, t) * 3.4;
  if (t >= p.tArrive) {
    // turn to the winner and show the voucher
    rot = lerp(rot, p.faceRot, ease((t - p.tArrive) / 0.7));
    present = Math.min(ease((t - p.tArrive - 0.2) / 0.6), 1 - ease((t - p.tStand - 0.4) / 0.5));
    // step to the ceremony spot next to where the winner will come out
    const m0 = p.tStand + 0.2,
      m1 = m0 + 1.3;
    const km = easeSine((t - m0) / (m1 - m0));
    x = lerp(0, p.attX, km);
    z = lerp(z, p.zc, km);
    walking = t > m0 && t < m1 ? 1 : 0;
    phase += km * 4;
    rot = lerp(rot, shortest(rot, Math.PI), ease((t - m0) / 0.6));
    // hand over the voucher
    reach = t > p.tHand0 ? ease((t - p.tHand0) / 0.7) : 0;
  }
  return { x, z, rot, walking, present, reach, phase, visible: true };
}

function totalDistance(p: CabinPlan, t: number) {
  let d = 0;
  for (const s of p.segments) {
    if (s.kind !== "walk" || t < s.t0) continue;
    const k = clamp01((t - s.t0) / (s.t1 - s.t0));
    d += Math.abs(s.z1 - s.z0) * easeSine(k);
  }
  return d;
}

const tmpA = new THREE.Vector3(),
  tmpB = new THREE.Vector3(),
  tmpC = new THREE.Vector3(),
  tmpD = new THREE.Vector3();

/** Camera position and look-at target at time t */
export function cameraAt(p: CabinPlan, t: number, att: AttState, outPos: THREE.Vector3, outLook: THREE.Vector3) {
  const zA = ATT_START_Z;
  const zEnd = Math.max(1.5, rowZ(p.rows) - 2.4);
  // 1) tour: dolly down the aisle looking at the passengers' faces
  if (t < T_TOUR) {
    const k = easeSine(t / T_TOUR);
    const z = lerp(-2.6, zEnd, k);
    outPos.set(Math.sin(t * 0.9) * 0.25, lerp(2.15, 1.95, k), z);
    outLook.set(Math.sin(t * 0.65 + 0.6) * 1.5, 1.05, z + 2.6);
    return;
  }
  // 2) fly back to the front above the heads
  if (t < T_FLYBACK) {
    const k = ease((t - T_TOUR) / (T_FLYBACK - T_TOUR));
    tmpA.set(0, 1.95, zEnd);
    tmpB.set(0.2, 1.55, zA + ORBIT_R + 0.3);
    outPos.lerpVectors(tmpA, tmpB, k);
    outPos.y += Math.sin(Math.PI * k) * 0.5;
    tmpC.set(0, 1.05, zEnd + 2.6);
    tmpD.set(0, 1.35, ATT_HIDDEN_Z);
    outLook.lerpVectors(tmpC, tmpD, ease(k * 1.2));
    return;
  }
  // 3) intro: facing the attendant
  if (t < T_INTRO_END) {
    const k = easeSine((t - T_FLYBACK) / (T_INTRO_END - T_FLYBACK));
    outPos.set(lerp(0.2, 0, k), lerp(1.55, 1.45, k), zA + lerp(ORBIT_R + 0.3, 1.5, k));
    outLook.set(0, 1.33, att.z);
    return;
  }
  // 4) orbit round to behind her
  if (t < T_ORBIT_END) {
    const k = ease((t - T_INTRO_END) / (T_ORBIT_END - T_INTRO_END));
    const a = -Math.PI * k;
    const r = lerp(1.5, ORBIT_R + 0.4, k);
    outPos.set(r * Math.sin(a), lerp(1.45, 2.1, k), zA + r * Math.cos(a));
    tmpA.set(0, 1.33, zA);
    tmpB.set(0.1, 1.0, zA + 2.6);
    outLook.lerpVectors(tmpA, tmpB, k);
    return;
  }
  // 5) random walk: stay on the "front" side of her so passengers' faces are visible
  tmpC.set(0.35, 2.1, att.z - 2.2);
  tmpD.set(0.0, 1.0, att.z + 1.6);
  if (t < p.tArrive - 0.4) {
    outPos.copy(tmpC);
    outLook.copy(tmpD);
    return;
  }
  // 6) close-up on the winner in their seat
  const k = ease((t - (p.tArrive - 0.4)) / 1.6);
  const push = easeSine((t - p.tArrive) / 3);
  tmpA.copy(closeupPos(p, push));
  tmpB.set(p.wx, lerp(1.12, 1.16, push), p.wz - 0.05);
  outPos.lerpVectors(tmpC, tmpA, k);
  outLook.lerpVectors(tmpD, tmpB, k);
  // 7) ceremony shot from the aisle: winner and attendant side by side
  const c0 = p.tExit + 0.2;
  const kc = ease((t - c0) / Math.max(1.4, p.tMeet - c0 + 0.4));
  if (kc > 0) {
    const push2 = easeSine((t - p.tMeet) / 5);
    tmpC.set(0, lerp(1.72, 1.62, push2), p.zc - lerp(2.55, 2.15, push2));
    tmpD.set(0, 1.08, p.zc);
    outPos.lerp(tmpC, kc);
    outLook.lerp(tmpD, kc);
  }
}

/** Close-up camera position: facing the winner, between two rows */
export function closeupPos(p: CabinPlan, push: number, out = new THREE.Vector3()) {
  // from the far side of the aisle, high enough to see over the seat in front, under the bins
  const x = -p.side * (p.winnerCol === 2 || p.winnerCol === 3 ? 0.05 : 0.25);
  return out.set(x, lerp(2.12, 2.02, push), p.wz - lerp(1.25, 1.05, push));
}

/** Where the winner is and how they move: seated → stand up → walk to the aisle → face the camera */
export type WinnerState = { x: number; z: number; yaw: number; stand: number; walking: number; phase: number; hold: number; cheer: number };
export function winnerAt(p: CabinPlan, t: number): WinnerState {
  const stand = ease((t - p.tStand) / 0.8);
  const exitYaw = p.side * (Math.PI / 2); // turned towards the aisle
  let yaw = lerp(0, exitYaw, ease((t - p.tExit) / 0.3));
  const kWalk = clamp01((t - p.tExit - 0.3) / (p.tMeet - p.tExit - 0.3));
  const x = lerp(p.wx, p.aisleX, easeSine(kWalk));
  const walking = t > p.tExit + 0.3 && t < p.tMeet ? 1 : 0;
  yaw = lerp(yaw, 0, ease((t - p.tMeet) / 0.5));
  const z = lerp(p.wz, p.zc, stand);
  return {
    x,
    z,
    yaw,
    stand,
    walking,
    phase: Math.abs(x - p.wx) * 9,
    hold: ease((t - p.tHand0 - 0.3) / 0.6),
    cheer: ease((t - p.tReveal - 0.2) / 0.6),
  };
}
