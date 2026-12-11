// Choreography for the presentation screen: attendant and camera positions over time.
//
//  0 – 10 s   camera tour down the aisle, showing every passenger
// 10 – 12.5   camera flies back to the front galley
// 12.5 – 17   the flight attendant steps out and shows the voucher
// 17 – 18.6   camera swings behind her
// 18.6 – ~50  she walks up and down the aisle at random (~30 s). At some stops she turns to a guest,
//             holds the voucher out and waggles it as if to hand it over… then pulls it back and walks on.
// then        at the winner's row she first teases the guest across the aisle (the twist),
//             then turns to the winner (any seat), hands over the voucher, close-up + reveal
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
const WALK_TIME = 33;
/** a fake-out: turn to a guest, hold the voucher out, waggle it, pull it back */
export const TEASE_TIME = 3.4;
const ORBIT_R = 1.8;

export type Segment = {
  t0: number;
  t1: number;
  z0: number;
  z1: number;
  kind: "walk" | "pause" | "tease";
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
  const SPEED = 1.35;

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
  // turn towards one side of the cabin (look = ±1.35 rad from the heading) and fake a hand-over
  const tease = (towards: number) => {
    // heading 0 faces +Z: turning by +a faces +X when walking towards the back
    const dir = Math.cos(heading) >= 0 ? 1 : -1;
    segments.push({ t0: t, t1: t + TEASE_TIME, z0: z, z1: z, kind: "tease", h0: heading, h1: heading, look: towards * dir * 1.35 });
    t += TEASE_TIME;
  };

  // random walk up and down the aisle for ~30 s
  const zMin = rowZ(1) - 0.2;
  const zMax = rowZ(rows) + 0.3;
  const finalZ = wz + STAND_DZ;
  const tEndWalk = T_ORBIT_END + WALK_TIME;
  // time to get from z to the winner: far away -> normal pace (+ one more tease), then the slow last 3 rows
  const approach = (from: number) => {
    const d = Math.abs(finalZ - from);
    return d > 4 * PITCH ? (d - 3 * PITCH) / SPEED + 0.5 + TEASE_TIME + (3 * PITCH) / 0.8 + 1.2 : d / 0.8 + 1.2;
  };
  let guard = 0;
  let stops = 0;
  while (guard++ < 40) {
    const remaining = tEndWalk - t;
    if (remaining <= approach(z) + TEASE_TIME + 1.5) break;
    // pick a row 2–6 rows away (short legs leave time for more stops)
    let target = z;
    for (let k = 0; k < 40; k++) {
      const r = 1 + Math.floor(rand() * rows);
      const zz = Math.min(zMax, Math.max(zMin, rowZ(r) + 0.1));
      const d = Math.abs(zz - z);
      if (d >= 2 * PITCH && (d <= 6 * PITCH || k > 30)) {
        target = zz;
        break;
      }
    }
    if (target === z) break;
    const legTime = Math.abs(target - z) / SPEED + 0.5;
    if (t + legTime + TEASE_TIME + approach(target) + TEASE_TIME > tEndWalk + 2) break;
    walkTo(target);
    // every other stop (and at random) is a tease in front of a guest; the others are quick looks
    if (stops < 2 || rand() < 0.6) tease(rand() < 0.5 ? -1 : 1);
    else pause(0.7 + rand() * 0.8, (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 0.5));
    stops++;
  }
  // make sure the last leg is long enough to build suspense
  if (Math.abs(finalZ - z) < 2 * PITCH) {
    const away = finalZ + (finalZ - zMin > zMax - finalZ ? -3 : 3) * PITCH;
    walkTo(Math.min(zMax, Math.max(zMin, away)));
    pause(0.8, 0.6);
  }
  // far from the winner: walk briskly to 3 rows away and tease someone there first
  if (Math.abs(finalZ - z) > 4 * PITCH) {
    walkTo(finalZ - Math.sign(finalZ - z) * 3 * PITCH);
    tease(rand() < 0.5 ? -1 : 1);
  }
  walkTo(finalZ, 0.8, 1.2);
  // the twist: she first offers it to the guest across the aisle from the winner… then turns round
  tease(-side);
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
  tease: number; // 0..1 holding the voucher out to a guest (fake-out)
  wave: number; // -1..1 waggling the voucher during a tease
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
    return { x: 0, z, rot: 0, walking, present, reach: 0, tease: 0, wave: 0, phase: (z - ATT_HIDDEN_Z) * 3.4, visible: t > T_TOUR };
  }
  let z = ATT_START_Z,
    rot = 0,
    walking = 0,
    present = 0,
    teaseK = 0,
    wave = 0;
  for (const s of p.segments) {
    if (t < s.t0) break;
    const k = clamp01((t - s.t0) / (s.t1 - s.t0));
    if (s.kind === "walk") {
      z = lerp(s.z0, s.z1, easeSine(k));
      rot = s.h1;
      if (k < 1) walking = Math.min(1, Math.min(k, 1 - k) * 6);
    } else if (s.kind === "tease") {
      z = s.z0;
      const e = t - s.t0,
        D = s.t1 - s.t0;
      const turn = ease(e / 0.5) * (1 - ease((e - (D - 0.5)) / 0.5));
      rot = s.h0 + s.look * turn;
      teaseK = k < 1 ? ease((e - 0.35) / 0.55) * (1 - ease((e - (D - 0.95)) / 0.5)) : 0;
      // waggle the card in front of the guest's face, faster and faster
      const w = clamp01((e - 0.9) / 0.3) * (1 - clamp01((e - (D - 1.0)) / 0.3));
      wave = w * Math.sin((e - 0.9) * (9 + e * 2));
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
  return { x, z, rot, walking, present, reach, tease: teaseK, wave, phase, visible: true };
}

/**
 * Party mode while the voucher is on its way: coloured "bar" lights in the cabin and the passengers
 * waving, clapping and cheering to be picked. 0..1, on from the start of the walk until she reaches the winner.
 */
export function partyAt(p: CabinPlan, t: number) {
  return ease((t - T_ORBIT_END + 0.6) / 1.4) * (1 - ease((t - (p.tArrive - 1.2)) / 1.2));
}

/** The tease in progress at time t, if any: which side, how far into it (0..1 blend for the camera) */
export function teaseAt(p: CabinPlan, t: number): { side: number; k: number; z: number } | null {
  for (const s of p.segments) {
    if (s.kind !== "tease" || t < s.t0 - 0.6 || t > s.t1 + 0.6) continue;
    const k = ease((t - s.t0 + 0.6) / 0.9) * (1 - ease((t - s.t1 + 0.4) / 0.9));
    // which side of the cabin she faces: rotation +look from a heading that faces +Z turns her to +X
    const facingSide = Math.sign(Math.sin(s.h0 + s.look));
    return { side: facingSide || 1, k, z: s.z0 };
  }
  return null;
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
  // during a tease: from across the aisle, on the guest she is teasing and the waggling voucher
  const tz = teaseAt(p, t);
  if (tz && tz.k > 0) {
    tmpA.set(-tz.side * 0.45, 1.9, tz.z - 1.5);
    tmpB.set(tz.side * 0.75, 1.12, tz.z + 0.2);
    tmpC.lerp(tmpA, tz.k);
    tmpD.lerp(tmpB, tz.k);
  }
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
