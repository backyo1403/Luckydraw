"use client";

import { forwardRef, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Guest } from "@/lib/data/types";
import { seatOf, shortName } from "@/lib/names";
import { PRESENTER, PRIZES } from "@/lib/config";
import { attendantAt, cameraAt, ease, partyAt, FRONT_Z, PART_FRONT_Z, PITCH, rowZ, SEAT_X, winnerAt, type Director } from "./director";
import { Figure, type FigureHandle } from "./Figure";
import {
  characterParts,
  geometry,
  HOLD,
  lerpPose,
  material,
  partWorld,
  partyPose,
  PRESENT,
  relaxedArms,
  seatedVariant,
  Skeleton,
  STANDING,
  walkPose,
  type Bone,
  type CharacterSpec,
  type Part,
  type Pose,
} from "./character";
import { hashStr } from "./hash";
import { beamTexture, bulkheadScreenTexture, C, carpetTexture, glowTexture, imageTexture, seatFabricTexture, voucherTexture, windowTexture } from "./textures";

const WALL_R = 2.65;
const WALL_CY = 1.05;

/* ---------------- Instanced helper ---------------- */
function InstancedStatic({
  geo,
  mat,
  matrices,
  colors,
  shadows,
}: {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  matrices: THREE.Matrix4[];
  colors?: THREE.Color[];
  shadows?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    matrices.forEach((mm, i) => im.setMatrixAt(i, mm));
    if (colors) colors.forEach((c, i) => im.setColorAt(i, c));
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, [matrices, colors]);
  if (!matrices.length) return null;
  return <instancedMesh ref={ref} args={[geo, mat, matrices.length]} frustumCulled={false} castShadow={shadows} receiveShadow={shadows} />;
}

const M = (x: number, y: number, z: number, rx = 0, sx = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, 1, 1));

/* ---------------- Cabin shell (Boeing 787 style) ---------------- */
function binShape(s: 1 | -1) {
  const pts: [number, number][] = [
    [2.05, 3.0],
    [2.45, 2.55],
    [2.42, 2.0],
  ];
  const sh = new THREE.Shape();
  const P = ([x, y]: [number, number]) => [s * x, y] as const;
  sh.moveTo(...P(pts[0]));
  sh.lineTo(...P(pts[1]));
  sh.lineTo(...P(pts[2]));
  sh.quadraticCurveTo(...P([1.8, 1.93]), ...P([1.27, 2.08]));
  sh.lineTo(...P([1.2, 2.18]));
  sh.quadraticCurveTo(...P([1.13, 2.42]), ...P([1.24, 2.66]));
  sh.quadraticCurveTo(...P([1.45, 2.92]), ...P([2.05, 3.0]));
  return sh;
}

function Shell({ rows, shadows }: { rows: number; shadows: boolean }) {
  const zBack = rowZ(rows) + 2.4;
  const len = zBack - FRONT_Z;
  const zMid = (zBack + FRONT_Z) / 2;
  const carpet = useMemo(() => carpetTexture(), []);
  const binLen = len - 3.2;
  const binZ0 = FRONT_Z + 1.6;
  const bins = useMemo(
    () =>
      ([1, -1] as const).map((s) => {
        const g = new THREE.ExtrudeGeometry(binShape(s), { depth: binLen, bevelEnabled: false, curveSegments: 16 });
        g.computeVertexNormals();
        return g;
      }),
    [binLen],
  );
  const seams = useMemo(() => {
    const m: THREE.Matrix4[] = [];
    for (let z = binZ0 + 1.0; z < binZ0 + binLen; z += 1.0) for (const s of [-1, 1]) m.push(M(s * 1.165, 2.42, z));
    return m;
  }, [binZ0, binLen]);
  const readingLights = useMemo(() => {
    const m: THREE.Matrix4[] = [];
    for (let r = 1; r <= rows; r++) for (const x of SEAT_X) m.push(M(x * 1.0, 2.035, rowZ(r) - 0.05));
    return m;
  }, [rows]);

  return (
    <group>
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, zMid]} receiveShadow={shadows}>
        <planeGeometry args={[5.2, len]} />
        <meshStandardMaterial map={carpet} roughness={0.96} />
      </mesh>
      {/* fuselage walls */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, WALL_CY, zMid]} receiveShadow={shadows}>
        <cylinderGeometry args={[WALL_R, WALL_R, len, 72, 1, true]} />
        <meshStandardMaterial color="#f4f2ee" roughness={0.6} side={THREE.BackSide} />
      </mesh>
      <Windows rows={rows} zBack={zBack} />
      {/* overhead bins */}
      {bins.map((g, i) => (
        <mesh key={i} geometry={g} position={[0, 0, binZ0]} castShadow={shadows} receiveShadow={shadows}>
          <meshStandardMaterial color="#f7f6f2" roughness={0.42} metalness={0.02} />
        </mesh>
      ))}
      <InstancedStatic geo={useMemo(() => new THREE.BoxGeometry(0.012, 0.42, 0.012), [])} mat={useMemo(() => new THREE.MeshStandardMaterial({ color: "#c9ccd0" }), [])} matrices={seams} />
      {/* passenger service units under the bins + reading lights */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.82, 2.03, binZ0 + binLen / 2]}>
          <boxGeometry args={[1.1, 0.02, binLen]} />
          <meshStandardMaterial color="#e3e5e7" roughness={0.5} />
        </mesh>
      ))}
      <InstancedStatic
        geo={useMemo(() => new THREE.CylinderGeometry(0.025, 0.025, 0.01, 12), [])}
        mat={useMemo(() => new THREE.MeshBasicMaterial({ color: "#fff4dc", toneMapped: false }), [])}
        matrices={readingLights}
      />
      {/* ceiling + warm cove lighting along the bins */}
      <mesh position={[0, 3.0, zMid]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.6, len]} />
        <meshStandardMaterial color="#f7f5f0" roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.2, 2.93, binZ0 + binLen / 2]}>
          <boxGeometry args={[0.05, 0.02, binLen]} />
          <meshBasicMaterial color="#ffe9c9" toneMapped={false} />
        </mesh>
      ))}
      {/* front galley wall + bulkhead with the doorway, rear bulkhead + galley */}
      <Galley z={FRONT_Z} facing={1} shadows={shadows} />
      <Bulkhead z={PART_FRONT_Z} facing={1} shadows={shadows} />
      <Bulkhead z={zBack - 0.9} facing={-1} shadows={shadows} />
      <Galley z={zBack} facing={-1} shadows={shadows} />
    </group>
  );
}

/* ---------------- Windows: shades pulled to different heights + sunlight on one side ---------------- */
const WIN_W = 0.31;
const WIN_H = 0.48;
const WIN_Y = 1.32;
const WIN_X = Math.sqrt(WALL_R * WALL_R - (WIN_Y - WALL_CY) ** 2) - 0.012;
/** the sun shines in from the right-hand side (+X), high and slightly from the front */
const SUN_SIDE = 1;
const SUN_DIR = new THREE.Vector3(-0.83, -0.52, 0.19).normalize();

function roundedRect(w: number, h: number, r: number, cutY = -h / 2) {
  // the window outline; with cutY the shape keeps only the part above cutY (a shade pulled down)
  const sh = new THREE.Shape();
  if (cutY <= -h / 2 + r) {
    sh.moveTo(-w / 2 + r, -h / 2);
    sh.lineTo(w / 2 - r, -h / 2);
    sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  } else {
    sh.moveTo(-w / 2, cutY);
    sh.lineTo(w / 2, cutY);
  }
  sh.lineTo(w / 2, h / 2 - r);
  sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  sh.lineTo(-w / 2 + r, h / 2);
  sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  if (cutY <= -h / 2 + r) {
    sh.lineTo(-w / 2, -h / 2 + r);
    sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  } else sh.lineTo(-w / 2, cutY);
  return sh;
}

function Windows({ rows, zBack }: { rows: number; zBack: number }) {
  const data = useMemo(() => {
    const list: { z: number; s: number; shade: number }[] = [];
    for (let i = -3; i <= rows + 2; i++) {
      const z = rowZ(i) - 0.05;
      if (z < PART_FRONT_Z + 0.4 || z > zBack - 1.3) continue;
      for (const s of [-1, 1]) {
        const h = hashStr(`win${i}${s}`);
        // passengers on the sunny side pull their shades down more often
        const opts = s === SUN_SIDE ? [0, 0, 0.35, 0.6, 1, 0.15, 0, 0.8] : [0, 0, 0, 0, 0.3, 1, 0, 0.5];
        list.push({ z, s, shade: opts[h % opts.length] });
      }
    }
    return list;
  }, [rows, zBack]);

  const winGeo = useMemo(() => {
    const g = new THREE.ShapeGeometry(roundedRect(WIN_W, WIN_H, 0.12), 8);
    const pos = g.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + WIN_W / 2) / WIN_W;
      uv[i * 2 + 1] = (pos.getY(i) + WIN_H / 2) / WIN_H;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return g;
  }, []);
  const mats = useMemo(() => {
    const tex = windowTexture();
    const sun = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    sun.color.setRGB(1.18, 1.1, 0.95); // bright, warm: the sun is on this side
    const shade = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    shade.color.setRGB(0.78, 0.86, 0.98);
    const blindSun = new THREE.MeshStandardMaterial({ color: "#e6dfcf", roughness: 0.8, emissive: "#ffb766", emissiveIntensity: 0.3, side: THREE.DoubleSide });
    const blind = new THREE.MeshStandardMaterial({ color: "#d9d4c8", roughness: 0.8, side: THREE.DoubleSide });
    const bezel = new THREE.MeshStandardMaterial({ color: "#dcd8cf", roughness: 0.5 });
    const handle = new THREE.MeshStandardMaterial({ color: "#8d949a", roughness: 0.4, metalness: 0.3 });
    const halo = new THREE.SpriteMaterial({ map: glowTexture(), color: "#ffd49a", transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const beam = new THREE.MeshBasicMaterial({
      map: beamTexture(),
      color: "#ffdcae",
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const patch = new THREE.MeshBasicMaterial({ map: glowTexture(), color: "#ffd9a6", transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    return { sun, shade, blindSun, blind, bezel, handle, halo, beam, patch };
  }, []);
  // the sunlight in the cabin fades while the party lights are on
  useFrame(() => {
    const k = 1 - 0.85 * cabinFx.party;
    mats.beam.opacity = 0.06 * k;
    mats.halo.opacity = 0.28 * k;
    mats.patch.opacity = 0.4 * k;
    mats.sun.color.setRGB(1.18 * k + 0.25 * (1 - k), 1.1 * k + 0.3 * (1 - k), 0.95 * k + 0.45 * (1 - k));
  });
  const bezelGeo = useMemo(() => {
    const outer = roundedRect(WIN_W + 0.09, WIN_H + 0.09, 0.16);
    const inner = roundedRect(WIN_W, WIN_H, 0.12);
    outer.holes.push(new THREE.Path(inner.getPoints(12).reverse()));
    return new THREE.ExtrudeGeometry(outer, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 10 });
  }, []);
  const shadeGeos = useMemo(() => {
    const m = new Map<number, THREE.BufferGeometry>();
    for (const d of data)
      if (d.shade > 0 && !m.has(d.shade)) m.set(d.shade, new THREE.ShapeGeometry(roundedRect(WIN_W - 0.004, WIN_H - 0.004, 0.118, WIN_H / 2 - d.shade * WIN_H), 8));
    return m;
  }, [data]);
  // a light shaft: the open part of the window swept along the sun direction
  const beamGeo = useMemo(() => {
    const L = 2.7;
    const g = new THREE.BufferGeometry();
    const P: number[] = [];
    const UV: number[] = [];
    const quad = (a: THREE.Vector3, b: THREE.Vector3) => {
      // a and b: two edges of the window opening; each swept along SUN_DIR
      const a2 = a.clone().addScaledVector(SUN_DIR, L);
      const b2 = b.clone().addScaledVector(SUN_DIR, L);
      P.push(...a.toArray(), ...b.toArray(), ...a2.toArray(), ...b.toArray(), ...b2.toArray(), ...a2.toArray());
      UV.push(0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0);
    };
    const h = WIN_H * 0.8,
      w = WIN_W * 0.75;
    const c = [
      new THREE.Vector3(0, -h / 2, -w / 2),
      new THREE.Vector3(0, -h / 2, w / 2),
      new THREE.Vector3(0, h / 2, w / 2),
      new THREE.Vector3(0, h / 2, -w / 2),
    ];
    for (let i = 0; i < 4; i++) quad(c[i], c[(i + 1) % 4]);
    quad(new THREE.Vector3(0, 0, -w / 2), new THREE.Vector3(0, 0, w / 2));
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2));
    return g;
  }, []);

  return (
    <group>
      {data.map(({ z, s, shade }) => {
        const sunny = s === SUN_SIDE;
        const open = 1 - shade;
        // where the middle of the beam reaches the floor
        const oy = WIN_Y - (shade * WIN_H) / 2;
        const tFloor = (oy - 0.02) / -SUN_DIR.y;
        const hit = new THREE.Vector3(s * WIN_X, oy, z).addScaledVector(SUN_DIR, tFloor);
        return (
          <group key={`${z}${s}`}>
            <mesh geometry={winGeo} material={sunny ? mats.sun : mats.shade} position={[s * WIN_X, WIN_Y, z]} rotation={[0, -s * (Math.PI / 2), 0]} />
            <mesh geometry={bezelGeo} material={mats.bezel} position={[s * (WIN_X + 0.006), WIN_Y, z]} rotation={[0, -s * (Math.PI / 2), 0]} />
            {shade > 0 && (
              <group position={[s * (WIN_X - 0.008), WIN_Y, z]} rotation={[0, -s * (Math.PI / 2), 0]}>
                <mesh geometry={shadeGeos.get(shade)} material={sunny ? mats.blindSun : mats.blind} />
                {/* pull handle at the bottom edge of the shade */}
                <mesh material={mats.handle} position={[0, WIN_H / 2 - shade * WIN_H + 0.012, 0.006]}>
                  <boxGeometry args={[0.1, 0.018, 0.012]} />
                </mesh>
              </group>
            )}
            {sunny && open > 0.3 && (
              <>
                <sprite material={mats.halo} position={[s * (WIN_X - 0.03), oy, z]} scale={[0.75 * open + 0.2, 0.75 * open + 0.2, 1]} />
                <mesh geometry={beamGeo} material={mats.beam} position={[s * (WIN_X - 0.01), oy, z]} scale={[1, open, 1]} />
                <mesh material={mats.patch} position={[hit.x, 0.012, hit.z]} rotation={[-Math.PI / 2, 0, 0.25]} scale={[0.95, 0.42 * open + 0.1, 1]}>
                  <planeGeometry args={[1, 1]} />
                </mesh>
              </>
            )}
          </group>
        );
      })}
    </group>
  );
}

/* ---------------- Bulkhead: a partition with the doorway, logo and a screen ---------------- */
const DOOR_HALF = 0.62;
const DOOR_TOP = 2.2;
function Bulkhead({ z, facing, shadows }: { z: number; facing: 1 | -1; shadows: boolean }) {
  const logo = useMemo(() => imageTexture("/brand/logo-color-compact.png"), []);
  const lotus = useMemo(() => imageTexture("/brand/lotus-gold.png"), []);
  const screen = useMemo(() => bulkheadScreenTexture(), []);
  const curtain = useMemo(() => {
    // gathered curtain at one side of the doorway: a pleated sheet
    const g = new THREE.PlaneGeometry(0.34, 2.12, 34, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.17) * 52) * 0.022);
    g.computeVertexNormals();
    return g;
  }, []);
  const panelW = WALL_R + 0.1 - DOOR_HALF;
  const f = facing;
  const front = z + f * 0.041; // the face towards the cabin
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* side panel */}
          <mesh position={[s * (DOOR_HALF + panelW / 2), 1.5, z]} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[panelW, 3.0, 0.08]} />
            <meshStandardMaterial color="#f1eee8" roughness={0.55} />
          </mesh>
          {/* teal kick strip + door post */}
          <mesh position={[s * (DOOR_HALF + panelW / 2), 0.07, front + f * 0.003]}>
            <boxGeometry args={[panelW, 0.14, 0.01]} />
            <meshStandardMaterial color="#4d5b61" roughness={0.6} />
          </mesh>
          <mesh position={[s * (DOOR_HALF + 0.03), DOOR_TOP / 2, z]}>
            <boxGeometry args={[0.07, DOOR_TOP, 0.12]} />
            <meshStandardMaterial color="#d9dcdf" roughness={0.4} metalness={0.1} />
          </mesh>
          {/* screen */}
          <mesh position={[s * 1.45, 1.78, front + f * 0.012]} rotation={[0, f > 0 ? 0 : Math.PI, 0]}>
            <boxGeometry args={[0.78, 0.48, 0.02]} />
            <meshStandardMaterial color="#1b1f22" roughness={0.3} />
          </mesh>
          <mesh position={[s * 1.45, 1.78, front + f * 0.024]} rotation={[0, f > 0 ? 0 : Math.PI, 0]}>
            <planeGeometry args={[0.72, 0.42]} />
            <meshBasicMaterial map={screen} toneMapped={false} color="#d8d8d8" />
          </mesh>
        </group>
      ))}
      {/* header above the doorway */}
      <mesh position={[0, (DOOR_TOP + 3.0) / 2, z]} castShadow={shadows}>
        <boxGeometry args={[DOOR_HALF * 2, 3.0 - DOOR_TOP, 0.08]} />
        <meshStandardMaterial color="#f1eee8" roughness={0.55} />
      </mesh>
      <mesh position={[0, DOOR_TOP - 0.03, z]}>
        <boxGeometry args={[DOOR_HALF * 2 + 0.06, 0.07, 0.12]} />
        <meshStandardMaterial color="#d9dcdf" roughness={0.4} metalness={0.1} />
      </mesh>
      {/* brand: the full logo at the front, the lotus at the rear */}
      {f > 0 ? (
        <mesh position={[0, 2.6, front + 0.004]}>
          <planeGeometry args={[2.3, 2.3 * (180 / 955)]} />
          <meshBasicMaterial map={logo} transparent color="#cfcfcf" polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      ) : (
        <mesh position={[0, 2.58, front - 0.004]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.62, 0.62 * (116 / 193)]} />
          <meshBasicMaterial map={lotus} transparent color="#d6d6d6" polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      )}
      {/* curtain gathered at the side of the doorway */}
      <mesh geometry={curtain} position={[0.43, 1.09, z + f * 0.07]} castShadow={shadows}>
        <meshStandardMaterial color="#0f6f8f" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0.3, 2.16, z + f * 0.07]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.75, 8]} />
        <meshStandardMaterial color="#b5bcc2" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

/* ---------------- Galley behind the bulkhead (seen through the doorway) ---------------- */
function Galley({ z, facing, shadows }: { z: number; facing: 1 | -1; shadows: boolean }) {
  const f = facing;
  const cells = useMemo(() => {
    const m: THREE.Matrix4[] = [];
    for (const x of [-0.92, -0.46, 0, 0.46, 0.92]) for (const y of [0.55, 1.05]) m.push(M(x, y, z + f * 0.22));
    return m;
  }, [z, f]);
  return (
    <group>
      <mesh position={[0, 1.6, z]} rotation={[0, f > 0 ? 0 : Math.PI, 0]} receiveShadow={shadows}>
        <planeGeometry args={[5.4, 3.4]} />
        <meshStandardMaterial color="#e6e3dd" roughness={0.6} />
      </mesh>
      {/* galley carts and stowage boxes */}
      <InstancedStatic
        geo={useMemo(() => new RoundedBoxGeometry(0.43, 0.46, 0.42, 2, 0.02), [])}
        mat={useMemo(() => new THREE.MeshStandardMaterial({ color: "#c6ccd1", metalness: 0.55, roughness: 0.35 }), [])}
        matrices={cells}
        shadows={shadows}
      />
      <mesh position={[0, 1.32, z + f * 0.25]}>
        <boxGeometry args={[2.4, 0.04, 0.5]} />
        <meshStandardMaterial color="#9aa3a9" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.95, z + f * 0.16]}>
        <boxGeometry args={[2.4, 0.5, 0.3]} />
        <meshStandardMaterial color="#d5d9dc" metalness={0.3} roughness={0.4} />
      </mesh>
      <pointLight position={[0, 2.5, z + f * 0.5]} intensity={2.2} distance={3} decay={1.6} color="#ffe2b8" />
    </group>
  );
}

/* ---------------- Seats (instanced) ---------------- */
function Seats({ rows, shadows }: { rows: number; shadows: boolean }) {
  const parts = useMemo(() => {
    const fabric = new THREE.MeshStandardMaterial({ map: seatFabricTexture(), roughness: 0.88 });
    const shell = new THREE.MeshStandardMaterial({ color: "#d9dcdf", roughness: 0.45, metalness: 0.05 });
    const pad = new THREE.MeshStandardMaterial({ color: "#3a3f45", roughness: 0.6 });
    const metal = new THREE.MeshStandardMaterial({ color: "#b5bcc2", roughness: 0.35, metalness: 0.7 });
    const belt = new THREE.MeshStandardMaterial({ color: "#86b6d3", roughness: 0.7 });
    const screen = new THREE.MeshStandardMaterial({ color: "#0c1820", emissive: "#2b5f80", emissiveIntensity: 0.6, roughness: 0.2 });
    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material) => ({ geo, mat, items: [] as THREE.Matrix4[] });
    const P = {
      cushion: mk(new RoundedBoxGeometry(0.46, 0.13, 0.5, 3, 0.045), fabric),
      back: mk(new RoundedBoxGeometry(0.46, 0.76, 0.12, 3, 0.045), fabric),
      head: mk(new RoundedBoxGeometry(0.43, 0.22, 0.14, 3, 0.055), fabric),
      shell: mk(new RoundedBoxGeometry(0.48, 1.02, 0.05, 2, 0.02), shell),
      screen: mk(new THREE.BoxGeometry(0.22, 0.13, 0.012), screen),
      leg: mk(new THREE.BoxGeometry(0.035, 0.36, 0.42), metal),
      belt: mk(new THREE.BoxGeometry(0.4, 0.008, 0.05), belt),
      armPad: mk(new RoundedBoxGeometry(0.065, 0.055, 0.44, 2, 0.02), pad),
      armSide: mk(new RoundedBoxGeometry(0.05, 0.22, 0.36, 2, 0.015), shell),
    };
    for (let r = 1; r <= rows; r++) {
      const z = rowZ(r);
      SEAT_X.forEach((x) => {
        P.cushion.items.push(M(x, 0.45, z - 0.02));
        P.back.items.push(M(x, 0.88, z + 0.27, 0.1));
        P.head.items.push(M(x, 1.3, z + 0.315, 0.1));
        P.shell.items.push(M(x, 0.93, z + 0.355, 0.1));
        P.screen.items.push(M(x, 1.1, z + 0.4, 0.1));
        P.leg.items.push(M(x - 0.17, 0.19, z), M(x + 0.17, 0.19, z));
        P.belt.items.push(M(x, 0.52, z - 0.06));
      });
      for (const s of [-1, 1])
        for (const ax of [0.46, 1.02, 1.58, 2.14]) {
          P.armPad.items.push(M(s * ax, 0.665, z - 0.03));
          P.armSide.items.push(M(s * ax, 0.53, z + 0.0));
        }
    }
    return Object.values(P);
  }, [rows]);
  return (
    <>
      {parts.map((p, i) => (
        <InstancedStatic key={`${rows}-${i}`} geo={p.geo} mat={p.mat} matrices={p.items} shadows={shadows} />
      ))}
    </>
  );
}

/* ---------------- Passengers (instanced, each with their own avatar) ---------------- */
export type Seated = { guest: Guest; x: number; z: number };

export const ATTENDANT_SPEC: CharacterSpec = {
  title: "Ms",
  avatar: { hair: "bun", hairColor: 0, skin: 0, outfit: "aodai", color: 0, shoes: "heels", shoeColor: 2, hat: "none", beard: "none", face: "happy" },
  outfitColor: "#36b3a5",
};

/** The guest presenter who hands over the grand prize (Business Class ticket) instead of the flight attendant */
export const PRESENTER_SPEC: CharacterSpec = {
  title: "Mr",
  avatar: { hair: "sidepart", hairColor: 0, skin: 1, outfit: "suit", color: 0, shoes: "shoes", shoeColor: 1, hat: "none", beard: "none", face: "happy" },
  outfitColor: "#0d1430", // navy suit
  look: { shirt: "#a9cdf5", tieDots: true, pin: true }, // light blue shirt, navy polka-dot tie, lapel pin
};

/** Name tag that floats above the presenter's head */
function PresenterLabel({ fig, name }: { fig: React.RefObject<FigureHandle | null>; name: string }) {
  const g = useRef<THREE.Group>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    if (!fig.current || !g.current) return;
    fig.current.boneWorld("head", v);
    g.current.position.set(v.x, v.y + 0.42, v.z);
    g.current.visible = fig.current.group?.visible ?? true;
  });
  return (
    <group ref={g}>
      <Html center distanceFactor={3.6} zIndexRange={[210, 160]}>
        <div
          style={{
            whiteSpace: "nowrap",
            padding: "4px 12px",
            borderRadius: 999,
            fontSize: 15,
            fontWeight: 700,
            fontFamily: "'Be Vietnam Pro', sans-serif",
            color: "#3b2a07",
            background: "linear-gradient(180deg,#f6dea0,#d4a640)",
            border: "2px solid #fff",
            boxShadow: "0 2px 10px rgba(0,0,0,.35)",
            pointerEvents: "none",
          }}
        >
          {name}
        </div>
      </Html>
    </group>
  );
}

export function seatedPoseFor(p: Seated): Pose {
  return { ...seatedVariant(hashStr(p.guest.id)), x: p.x, z: p.z };
}

/** Shared per-frame effects state: the scene that is showing sets it, the crowd and lights read it */
export const cabinFx = { party: 0, t: 0 };

/** Bones whose parts move when the passengers wave, clap and cheer */
const MOVING = new Set<Bone>(["shL", "elL", "handL", "shR", "elR", "handR", "head"]);

/**
 * Passengers, instanced: everything is placed once, except arms and heads, which are re-posed every frame
 * while the party is on (waving, clapping, cheering, bopping) and settle back when it ends.
 */
function Crowd({ people, shadows }: { people: Seated[]; shadows: boolean }) {
  const data = useMemo(() => {
    const stat = new Map<string, { geo: string; mat: string; m: THREE.Matrix4[]; c: THREE.Color[] }>();
    const dyn = new Map<string, { geo: string; mat: string; parts: { person: number; part: Part }[]; c: THREE.Color[] }>();
    const sk = new Skeleton();
    people.forEach((p, i) => {
      sk.apply(seatedPoseFor(p));
      for (const part of characterParts({ title: p.guest.title, avatar: p.guest.avatar })) {
        if (part.when === "standing") continue;
        const key = `${part.geo}|${part.mat}`;
        if (MOVING.has(part.bone)) {
          let e = dyn.get(key);
          if (!e) dyn.set(key, (e = { geo: part.geo, mat: part.mat, parts: [], c: [] }));
          e.parts.push({ person: i, part });
          e.c.push(new THREE.Color(part.color));
        } else {
          let e = stat.get(key);
          if (!e) stat.set(key, (e = { geo: part.geo, mat: part.mat, m: [], c: [] }));
          e.m.push(partWorld(part, sk));
          e.c.push(new THREE.Color(part.color));
        }
      }
    });
    return { stat: Array.from(stat.values()), dyn: Array.from(dyn.values()) };
  }, [people]);

  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const sk = useMemo(() => new Skeleton(), []);
  const seeds = useMemo(() => people.map((p) => hashStr(p.guest.id + "party")), [people]);
  const bases = useMemo(() => people.map((p) => seatedPoseFor(p)), [people]);
  const last = useRef(-1);
  const tmpM = useMemo(() => new THREE.Matrix4(), []);
  // each person's moving parts: which instanced mesh and which instance
  const byPerson = useMemo(() => {
    const out: { mesh: number; idx: number; part: Part }[][] = people.map(() => []);
    data.dyn.forEach((e, mi) => e.parts.forEach((pp, idx) => out[pp.person].push({ mesh: mi, idx, part: pp.part })));
    return out;
  }, [data, people]);

  // pose every passenger's arms and head (once when calm, every frame while the party is on)
  useFrame(() => {
    const k = cabinFx.party;
    if (k <= 0 && last.current === 0) return;
    last.current = k > 0 ? 1 : 0;
    // one skeleton pass per person, then write that person's moving parts
    people.forEach((_, i) => {
      sk.apply(partyPose(bases[i], seeds[i], cabinFx.t, k));
      for (const it of byPerson[i]) meshes.current[it.mesh]?.setMatrixAt(it.idx, partWorld(it.part, sk, tmpM));
    });
    meshes.current.forEach((m) => m && (m.instanceMatrix.needsUpdate = true));
  });

  return (
    <>
      {data.stat.map((e) => (
        <InstancedStatic
          key={`${e.geo}|${e.mat}|${e.m.length}|${people.length}`}
          geo={geometry(e.geo)}
          mat={material(e.mat as never)}
          matrices={e.m}
          colors={e.c}
          shadows={shadows && !e.mat.startsWith("face_")}
        />
      ))}
      {data.dyn.map((e, i) => (
        <DynamicInstances
          key={`d|${e.geo}|${e.mat}|${e.parts.length}|${people.length}`}
          ref={(m) => {
            meshes.current[i] = m;
            last.current = -1; // re-pose after (re)mount
          }}
          geo={geometry(e.geo)}
          mat={material(e.mat as never)}
          count={e.parts.length}
          colors={e.c}
          shadows={shadows && !e.mat.startsWith("face_")}
        />
      ))}
    </>
  );
}

const DynamicInstances = forwardRef<
  THREE.InstancedMesh,
  { geo: THREE.BufferGeometry; mat: THREE.Material; count: number; colors: THREE.Color[]; shadows?: boolean }
>(function DynamicInstances({ geo, mat, count, colors, shadows }, ref) {
  const local = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = local.current;
    if (!im) return;
    colors.forEach((c, i) => im.setColorAt(i, c));
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }, [colors]);
  return (
    <instancedMesh
      ref={(m) => {
        local.current = m;
        if (typeof ref === "function") ref(m);
        else if (ref) ref.current = m;
      }}
      args={[geo, mat, count]}
      frustumCulled={false}
      castShadow={shadows}
      receiveShadow={shadows}
    />
  );
});

/* ---------------- Party lights: coloured "bar" lights sweeping the cabin ---------------- */
const PARTY_COLORS = ["#ff2bd6", "#22d3ff", "#ffd400", "#7c4dff", "#2bff88", "#ff6a1f"];
function PartyLights({ rows }: { rows: number }) {
  const zEnd = rowZ(rows) + 0.5;
  // coloured point lights spread over the cabin, each zone its own colour, pulsing to the beat
  const zones = useMemo(() => {
    const n = 4;
    return Array.from({ length: n }, (_, i) => PART_FRONT_Z + 1.2 + ((zEnd - PART_FRONT_Z - 1.2) * (i + 0.5)) / n);
  }, [zEnd]);
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  // moving-head beams hanging from the ceiling
  const beams = useMemo(() => {
    const out: { x: number; z: number; c: number }[] = [];
    let c = 0;
    for (let z = PART_FRONT_Z + 1.6; z < zEnd; z += 2.2) for (const x of [-0.75, 0.75]) out.push({ x, z, c: c++ });
    return out;
  }, [zEnd]);
  const beamRefs = useRef<(THREE.Mesh | null)[]>([]);
  const beamGeo = useMemo(() => {
    const g = new THREE.ConeGeometry(0.42, 2.5, 24, 1, true);
    g.translate(0, -1.25, 0); // apex at the top (the lamp), opening downwards
    return g;
  }, []);
  const beamMats = useMemo(
    () =>
      beams.map(
        (b) =>
          new THREE.MeshBasicMaterial({
            color: PARTY_COLORS[b.c % PARTY_COLORS.length],
            map: beamTexture(),
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
          }),
      ),
    [beams],
  );
  const col = useMemo(() => new THREE.Color(), []);
  useFrame(() => {
    const k = cabinFx.party;
    const t = cabinFx.t;
    const beat = Math.pow(0.5 + 0.5 * Math.cos(t * Math.PI * 2 * 2.1), 3); // ~126 bpm pulse
    lights.current.forEach((l, i) => {
      if (!l) return;
      // each zone steps through the colours, a beat apart from its neighbours
      const step = Math.floor(t * 2.1 + i * 1.5);
      col.set(PARTY_COLORS[(step + i * 2) % PARTY_COLORS.length]);
      l.color.copy(col);
      l.intensity = k * (5 + 9 * beat);
      l.position.x = Math.sin(t * 1.3 + i * 1.7) * 1.1;
    });
    beamRefs.current.forEach((m, i) => {
      if (!m) return;
      const b = beams[i];
      m.visible = k > 0.01;
      m.rotation.set(Math.sin(t * 1.6 + i) * 0.55, 0, Math.cos(t * 1.25 + i * 0.7) * 0.5);
      const mat = beamMats[i];
      mat.opacity = k * (0.16 + 0.16 * beat);
      const step = Math.floor(t * 2.1 + b.c);
      mat.color.set(PARTY_COLORS[step % PARTY_COLORS.length]);
    });
  });
  return (
    <group>
      {zones.map((z, i) => (
        <pointLight
          key={z}
          ref={(l) => {
            lights.current[i] = l;
          }}
          position={[0, 2.45, z]}
          intensity={0}
          distance={5.5}
          decay={1.4}
        />
      ))}
      {beams.map((b, i) => (
        <mesh
          key={`${b.x}|${b.z}`}
          ref={(m) => {
            beamRefs.current[i] = m;
          }}
          geometry={beamGeo}
          material={beamMats[i]}
          position={[b.x, 2.9, b.z]}
          visible={false}
        />
      ))}
    </group>
  );
}

/* ---------------- Name labels ---------------- */
const labelStyle = (title: string): React.CSSProperties => ({
  whiteSpace: "nowrap",
  padding: "3px 9px",
  borderRadius: 999,
  fontSize: 13,
  fontWeight: 600,
  fontFamily: "'Be Vietnam Pro', sans-serif",
  color: "#fff",
  background: "rgba(6,74,92,.9)",
  border: `1.5px solid ${title === "Mr" ? "rgba(140,200,255,.85)" : "rgba(255,170,205,.9)"}`,
  boxShadow: "0 2px 6px rgba(0,0,0,.25)",
  transition: "transform .5s, background .5s, opacity .25s",
  pointerEvents: "none",
  opacity: 0,
});

function Labels({ people, revealRef }: { people: Seated[]; revealRef: React.MutableRefObject<boolean> }) {
  const els = useRef<(HTMLDivElement | null)[]>([]);
  const { camera } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const rev = revealRef.current;
    people.forEach((p, i) => {
      const el = els.current[i];
      if (!el) return;
      v.set(p.x, 1.62, p.z);
      const d = v.distanceTo(camera.position);
      let o = d < 1.1 || d > 6.5 ? 0 : d > 5 ? (6.5 - d) / 1.5 : 1;
      if (rev) o *= 0.15;
      el.style.opacity = o.toFixed(2);
    });
  });
  return (
    <>
      {people.map((p, i) => (
        <Html key={p.guest.id} position={[p.x, 1.62, p.z + 0.05]} center distanceFactor={3.6} zIndexRange={[100, 0]}>
          <div
            ref={(el) => {
              els.current[i] = el;
            }}
            style={labelStyle(p.guest.title)}
          >
            {shortName(p.guest.fullName, p.guest.title)}
          </div>
        </Html>
      ))}
    </>
  );
}

function WinnerLabel({ guest, gRef, revealRef }: { guest: Guest; gRef: React.RefObject<THREE.Group | null>; revealRef: React.MutableRefObject<boolean> }) {
  const el = useRef<HTMLDivElement>(null);
  const { camera } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  const done = useRef(false);
  useFrame(() => {
    if (!el.current || !gRef.current) return;
    gRef.current.getWorldPosition(v);
    const d = v.distanceTo(camera.position);
    el.current.style.opacity = revealRef.current || (d > 1.1 && d < 6.5) ? "1" : "0";
    if (revealRef.current && !done.current) {
      done.current = true;
      Object.assign(el.current.style, {
        background: "linear-gradient(180deg,#f0d58c,#c9a24b)",
        color: "#3b2a07",
        border: "2px solid #fff",
        transform: "scale(1.3)",
        boxShadow: "0 0 24px rgba(255,215,120,.9)",
      });
    }
  });
  return (
    <group ref={gRef}>
      <Html center distanceFactor={3.6} zIndexRange={[200, 150]}>
        <div ref={el} style={labelStyle(guest.title)}>
          {shortName(guest.fullName, guest.title)}
        </div>
      </Html>
    </group>
  );
}

/* ---------------- Voucher ---------------- */
function Voucher({ prizeId, vRef }: { prizeId: string; vRef: React.RefObject<THREE.Group | null> }) {
  const prize = PRIZES.find((p) => p.id === prizeId) ?? PRIZES[0];
  const tex = useMemo(() => voucherTexture(prize.label, prize.sub), [prize]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, color: "#eaeaea", transparent: true, toneMapped: false, side: THREE.FrontSide }), [tex]);
  return (
    <group ref={vRef}>
      <mesh material={mat}>
        <planeGeometry args={[0.52, 0.305]} />
      </mesh>
      <mesh material={mat} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.52, 0.305]} />
      </mesh>
      <pointLight color="#ffd98a" intensity={0.5} distance={1.2} decay={2} position={[0, 0, 0.2]} />
    </group>
  );
}

/* ---------------- Environment lighting (soft reflections) ---------------- */
export function RoomEnv({ intensity = 0.45 }: { intensity?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const prev = scene.environment;
    const prevI = scene.environmentIntensity;
    scene.environment = env;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = prev;
      scene.environmentIntensity = prevI;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, intensity]);
  return null;
}

/* ---------------- Cabin lights (shared by the draw and the idle cabin view) ---------------- */
export function CabinLights({ rows, hq, sunRef }: { rows: number; hq: boolean; sunRef?: React.RefObject<THREE.DirectionalLight | null> }) {
  const local = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const warm = useRef<(THREE.PointLight | null)[]>([]);
  const { scene } = useThree();
  // the cabin lights go down for the party (like a bar), and come back up for the hand-over
  useFrame(() => {
    const dim = 1 - 0.8 * cabinFx.party;
    scene.environmentIntensity = 0.45 * (1 - 0.7 * cabinFx.party);
    if (hemi.current) hemi.current.intensity = 0.75 * dim;
    if (sun.current) sun.current.intensity = 1.6 * dim;
    warm.current.forEach((l) => l && (l.intensity = 3 * dim));
  });
  const sun = sunRef ?? local;
  const zMid = (rowZ(rows) + 2.4 + FRONT_Z) / 2;
  const len = rowZ(rows) + 2.4 - FRONT_Z;
  useLayoutEffect(() => {
    const l = sun.current;
    if (!l) return;
    l.target.position.set(0, 0, zMid);
    l.target.updateMatrixWorld();
    const cam = l.shadow.camera as THREE.OrthographicCamera;
    cam.up.set(0, 0, 1); // the light looks almost straight down
    cam.left = -3.2;
    cam.right = 3.2;
    cam.top = len / 2 + 1;
    cam.bottom = -len / 2 - 1;
    cam.near = 0.5;
    cam.far = 12;
    cam.updateProjectionMatrix();
  }, [zMid, len, sun]);
  return (
    <>
      <color attach="background" args={["#1a2226"]} />
      <RoomEnv />
      <hemisphereLight ref={hemi} args={["#fffaf0", "#46545c", 0.75]} />
      <directionalLight
        ref={sun}
        position={[1.2, 6, zMid - 0.6]}
        intensity={1.6}
        color="#fff6ea"
        castShadow={hq}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* warm sunlight from the windows on the sunny side */}
      <directionalLight position={[SUN_SIDE * 6, 3.6, zMid - 1.4]} intensity={0.55} color="#ffd8a8" />
      {Array.from({ length: Math.ceil((rows + 6) / 4) }, (_, i) => FRONT_Z + 1.5 + i * 4 * PITCH).map((z, i) => (
        <pointLight
          key={z}
          ref={(l) => {
            warm.current[i] = l;
          }}
          position={[0, 2.6, z]}
          intensity={3}
          distance={6}
          decay={1.6}
          color="#ffe7c7"
        />
      ))}
      <PartyLights rows={rows} />
    </>
  );
}

/* ---------------- Cabin scene + director ---------------- */
export function CabinScene({
  director,
  people,
  winner,
  prizeId,
  revealRef,
  hq,
}: {
  director: React.MutableRefObject<Director>;
  people: Seated[];
  winner: Seated | null;
  prizeId: string;
  revealRef: React.MutableRefObject<boolean>;
  hq: boolean;
}) {
  const plan = director.current.plan!;
  const presenter = prizeId === PRESENTER.prizeId;
  const crowd = useMemo(() => people.filter((p) => p.guest.id !== winner?.guest.id), [people, winner]);
  const att = useRef<FigureHandle>(null);
  const win = useRef<FigureHandle>(null);
  const winLabel = useRef<THREE.Group>(null);
  const voucher = useRef<THREE.Group>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const spotTarget = useRef<THREE.Object3D>(null);
  const ambient = useRef<THREE.AmbientLight>(null);
  const attLight = useRef<THREE.PointLight>(null);
  const { camera } = useThree();
  const cam = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), curLook: new THREE.Vector3(), init: false }), []);
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() }), []);
  const winnerSpec = useMemo<CharacterSpec | null>(() => (winner ? { title: winner.guest.title, avatar: winner.guest.avatar } : null), [winner]);
  const winnerSeated = useMemo(() => (winner ? seatedPoseFor(winner) : null), [winner]);
  const side = plan.side;
  const attInner = side < 0 ? "L" : "R"; // attendant's arm towards the winner during the ceremony
  const winInner = side < 0 ? "R" : "L";

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const d = director.current;
    const t = d.freeze ?? (performance.now() - d.t0) / 1000;
    const st = attendantAt(plan, t);
    cabinFx.party = partyAt(plan, t);
    cabinFx.t = t;
    const hold = Math.max(Math.min(1, st.present * 3), Math.min(1, st.tease * 3), t >= plan.tArrive ? ease((t - plan.tArrive) / 0.5) : 0);

    // --- flight attendant ---
    if (att.current) {
      let pose: Pose = walkPose({ ...STANDING, x: st.x, z: st.z, yaw: st.rot + Math.PI }, st.phase * Math.PI, st.walking);
      // arms: relaxed (voucher in one hand at her side) -> both hands holding it -> showing it
      const arms = lerpArms(relaxedArms(st.phase * Math.PI, st.walking), HOLD, hold);
      pose = { ...pose, ...lerpArms(arms, PRESENT, st.present) };
      // fake-out: arms stretched out towards the guest, waggling
      if (st.tease > 0) {
        const OFFER = { shL: 1.42 + st.wave * 0.08, shR: 1.42 - st.wave * 0.08, shOutL: -0.22, shOutR: -0.22, elL: 0.22, elR: 0.22 };
        pose = { ...pose, ...lerpArms(pose as typeof HOLD, OFFER, st.tease) };
      }
      if (st.reach > 0) {
        const inner = { sh: 0.85, out: -0.15, el: 0.55 };
        const outer = { sh: 0.12, out: 0.14, el: 0.25 };
        const a = attInner === "L" ? inner : outer,
          b = attInner === "L" ? outer : inner;
        pose = {
          ...pose,
          shL: lerp(pose.shL, a.sh, st.reach),
          shOutL: lerp(pose.shOutL, a.out, st.reach),
          elL: lerp(pose.elL, a.el, st.reach),
          shR: lerp(pose.shR, b.sh, st.reach),
          shOutR: lerp(pose.shOutR, b.out, st.reach),
          elR: lerp(pose.elR, b.el, st.reach),
        };
      }
      att.current.apply(pose);
      if (att.current.group) att.current.group.visible = st.visible;
    }

    // --- winner: stands up, walks to the aisle, faces the camera ---
    const ws = winnerAt(plan, t);
    if (win.current && winnerSeated) {
      // while seated the winner waves and claps like everyone else (no giveaway)
      const seatedNow = partyPose(winnerSeated, hashStr(winner!.guest.id + "party"), t, cabinFx.party);
      let pose = lerpPose(seatedNow, { ...STANDING, x: ws.x, z: ws.z }, ws.stand);
      pose = walkPose({ ...pose, x: ws.x, z: ws.z, yaw: ws.yaw }, ws.phase, ws.walking);
      if (ws.hold > 0 || ws.cheer > 0) {
        const wave = Math.sin(t * 7) * 0.15 * ws.cheer;
        const inner = { sh: lerp(0.05, 0.85, ws.hold), out: lerp(0.1, -0.15, ws.hold), el: lerp(0.15, 0.55, ws.hold) };
        const outer = { sh: lerp(0.05, 2.75, ws.cheer), out: lerp(0.1, 0.3 + wave, ws.cheer), el: lerp(0.15, 0.25, ws.cheer) };
        const a = winInner === "L" ? inner : outer,
          b = winInner === "L" ? outer : inner;
        pose = { ...pose, shL: a.sh, shOutL: a.out, elL: a.el, shR: b.sh, shOutR: b.out, elR: b.el };
      }
      win.current.apply(pose);
      if (winLabel.current) {
        win.current.boneWorld("head", tmp.c);
        winLabel.current.position.set(tmp.c.x, tmp.c.y + 0.5, tmp.c.z + 0.02);
      }
    }

    // --- voucher ---
    const v = voucher.current;
    if (v && att.current) {
      v.visible = st.visible;
      att.current.boneWorld("handL", tmp.a);
      att.current.boneWorld("handR", tmp.b);
      const carry = tmp.b.clone();
      const hands = tmp.a.add(tmp.b).multiplyScalar(0.5);
      const fwd = new THREE.Vector3(Math.sin(st.rot), 0, Math.cos(st.rot));
      // the card sits just in front of her hands, its lower edge resting in them (no hands through the card)
      const halfH = 0.305 / 2;
      hands.addScaledVector(fwd, 0.075);
      hands.y += halfH - 0.022;
      // carried in her right hand, upright at her side like a folder
      const right = new THREE.Vector3(-Math.cos(st.rot), 0, Math.sin(st.rot));
      carry.addScaledVector(right, 0.035).addScaledVector(fwd, 0.04);
      carry.y -= 0.1;
      hands.lerpVectors(carry, hands, ease(hold));
      // waggle the card sideways in front of the teased guest
      if (st.tease > 0) {
        hands.addScaledVector(right, st.wave * 0.06 * st.tease);
        hands.addScaledVector(fwd, 0.03 * st.tease);
      }
      // ceremony: both inner hands (hers and the winner's) hold the bottom edge, card in front of them
      const C = new THREE.Vector3(0, 1.12, plan.zc - 0.24);
      if (win.current) {
        att.current.boneWorld(`hand${attInner}`, tmp.c);
        const hA = tmp.c.clone();
        win.current.boneWorld(`hand${winInner}`, tmp.c);
        const grow = 1 + 0.15 * ease((t - plan.tReveal) / 0.6);
        C.set((hA.x + tmp.c.x) / 2, Math.max(hA.y, tmp.c.y) + halfH * grow - 0.025, Math.min(hA.z, tmp.c.z) - 0.06);
      }
      const kHand = ease((t - plan.tHand0) / (plan.tHand1 - plan.tHand0));
      const p = new THREE.Vector3().lerpVectors(hands, C, kHand);
      p.y += Math.sin(Math.PI * kHand) * 0.08;
      v.position.copy(p);
      let targetRot = Math.PI; // facing the ceremony camera
      while (targetRot - st.rot > Math.PI) targetRot -= Math.PI * 2;
      while (targetRot - st.rot < -Math.PI) targetRot += Math.PI * 2;
      const yawHold = lerp(st.rot + Math.PI / 2, st.rot, ease(hold));
      v.rotation.set(-0.06 * st.present - 0.04 * kHand, lerp(yawHold, targetRot, kHand), st.wave * 0.22 * st.tease, "YXZ");
      v.scale.setScalar((1 + 0.05 * Math.sin(t * 6) * (1 - kHand)) * (1 + 0.15 * ease((t - plan.tReveal) / 0.6)));
    }

    // --- lighting ---
    const kSpot = ease((t - plan.tReveal + 0.4) / 0.8);
    if (spot.current) spot.current.intensity = 18 * kSpot;
    if (ambient.current) ambient.current.intensity = 0.55 - 0.3 * kSpot;
    if (attLight.current) attLight.current.position.set(st.x + 0.3, 2.0, st.z - 0.9);
    if (t >= plan.tReveal) revealRef.current = true;

    // --- camera ---
    cameraAt(plan, t, st, cam.pos, cam.look);
    if (!cam.init) {
      camera.position.copy(cam.pos);
      cam.curLook.copy(cam.look);
      cam.init = true;
    }
    const k = d.freeze !== undefined ? 1 : 1 - Math.exp(-dt * 5);
    camera.position.lerp(cam.pos, k);
    cam.curLook.lerp(cam.look, k);
    camera.lookAt(cam.curLook);
    const pc = camera as THREE.PerspectiveCamera;
    const fov = t > plan.tArrive ? THREE.MathUtils.lerp(55, 47, ease((t - plan.tArrive) / 3)) : 55;
    if (Math.abs(pc.fov - fov) > 0.01) {
      pc.fov = fov;
      pc.updateProjectionMatrix();
    }
  });

  return (
    <>
      <CabinLights rows={plan.rows} hq={hq} />
      <ambientLight ref={ambient} intensity={0.55} color="#fff3e2" />
      <pointLight ref={attLight} intensity={2} distance={3} decay={1.5} color="#fff2df" />
      <object3D ref={spotTarget} position={[0, 1.0, plan.zc]} />
      <spotLight ref={spot} position={[0, 2.85, plan.zc - 0.9]} angle={0.5} penumbra={0.6} intensity={0} distance={5} decay={1.2} color="#fff1c9" />
      <SpotTargetBinder spot={spot} target={spotTarget} />

      <Shell rows={plan.rows} shadows={hq} />
      <Seats rows={plan.rows} shadows={hq} />
      <Crowd people={crowd} shadows={hq} />
      <Labels people={crowd} revealRef={revealRef} />
      {winner && winnerSpec && (
        <>
          <Figure ref={win} spec={winnerSpec} pose={winnerSeated!} shadows={hq} />
          <WinnerLabel guest={winner.guest} gRef={winLabel} revealRef={revealRef} />
        </>
      )}
      <Figure ref={att} spec={presenter ? PRESENTER_SPEC : ATTENDANT_SPEC} pose={STANDING} shadows={hq} />
      {presenter && <PresenterLabel fig={att} name={PRESENTER.name} />}
      <Voucher prizeId={prizeId} vRef={voucher} />
    </>
  );
}

/* ---------------- Idle cabin view (admin camera "Cabin") ---------------- */
export function CabinIdle({ people, rows, hq }: { people: Seated[]; rows: number; hq: boolean }) {
  const att = useRef<FigureHandle>(null);
  const noReveal = useRef(false);
  const { camera } = useThree();
  const look = useMemo(() => new THREE.Vector3(), []);
  const zEnd = Math.max(1.5, rowZ(rows) - 2.4);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    cabinFx.party = 0;
    cabinFx.t = t;
    // camera: slow dolly up and down the aisle, looking at the passengers' faces
    const k = (1 - Math.cos((t * Math.PI * 2) / 46)) / 2;
    const z = lerp(-2.6, zEnd, k);
    camera.position.set(Math.sin(t * 0.3) * 0.3, 2.02 + Math.sin(t * 0.2) * 0.06, z);
    look.set(Math.sin(t * 0.23 + 0.8) * 1.5, 1.05, z + 2.6);
    // test hook: window.__vnaCabinCam = { pos: [x, y, z], look: [x, y, z] }
    const dbg = (window as unknown as { __vnaCabinCam?: { pos: number[]; look: number[] } }).__vnaCabinCam;
    if (dbg) {
      camera.position.set(dbg.pos[0], dbg.pos[1], dbg.pos[2]);
      look.set(dbg.look[0], dbg.look[1], dbg.look[2]);
    }
    camera.lookAt(look);
    const pc = camera as THREE.PerspectiveCamera;
    if (pc.fov !== 55) {
      pc.fov = 55;
      pc.updateProjectionMatrix();
    }
    // the flight attendant strolls along the aisle
    const P = 26;
    const ph = (t % P) / P;
    const forward = ph < 0.5;
    const kk = forward ? ph * 2 : (1 - ph) * 2;
    const az = lerp(0.3, rowZ(rows) + 0.2, (1 - Math.cos(Math.PI * kk)) / 2);
    const edge = Math.min(kk, 1 - kk);
    att.current?.apply({
      ...walkPose({ ...STANDING, z: az, yaw: forward ? Math.PI : 0, ...relaxedArms(t * 5.5, edge > 0.03 ? 1 : 0) }, t * 5.5, edge > 0.03 ? 1 : 0),
    });
  });
  return (
    <>
      <CabinLights rows={rows} hq={hq} />
      <ambientLight intensity={0.55} color="#fff3e2" />
      <Shell rows={rows} shadows={hq} />
      <Seats rows={rows} shadows={hq} />
      <Crowd people={people} shadows={hq} />
      <Labels people={people} revealRef={noReveal} />
      <Figure ref={att} spec={ATTENDANT_SPEC} pose={STANDING} shadows={hq} />
    </>
  );
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function lerpArms(a: typeof HOLD, b: typeof PRESENT, k: number) {
  return {
    shL: lerp(a.shL, b.shL, k),
    shR: lerp(a.shR, b.shR, k),
    shOutL: lerp(a.shOutL, b.shOutL, k),
    shOutR: lerp(a.shOutR, b.shOutR, k),
    elL: lerp(a.elL, b.elL, k),
    elR: lerp(a.elR, b.elR, k),
  };
}

export { Shell, Seats, Crowd, Labels };

function SpotTargetBinder({ spot, target }: { spot: React.RefObject<THREE.SpotLight | null>; target: React.RefObject<THREE.Object3D | null> }) {
  useLayoutEffect(() => {
    if (spot.current && target.current) spot.current.target = target.current;
  }, [spot, target]);
  return null;
}

/** Seat present guests by their check-in sequence number */
export function seatPeople(guests: Guest[]): { people: Seated[]; rows: number } {
  const people = guests
    .filter((g) => g.status === "active" && !g.noShow)
    .map((g) => {
      const s = seatOf(g);
      return { guest: g, x: SEAT_X[s.col], z: rowZ(s.row) };
    });
  const maxRow = guests.reduce((m, g) => Math.max(m, seatOf(g).row), 0);
  return { people, rows: Math.max(5, maxRow) };
}

export { C };
