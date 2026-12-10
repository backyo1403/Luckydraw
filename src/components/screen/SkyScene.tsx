"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Stars } from "@react-three/drei";
import * as THREE from "three";
import { Plane } from "./Plane";
import { cloudTexture, glowTexture } from "./textures";
import type { Director } from "./director";
import { FLYIN_DURATION } from "./director";

const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// Direction towards the sun (low, golden-hour sun in the west)
export const SUN_DIR = new THREE.Vector3(-0.55, 0.3, -0.78).normalize();

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sun: { value: SUN_DIR } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP; uniform vec3 sun;
      void main(){
        float h = vP.y;
        vec3 top = vec3(0.03,0.08,0.2);
        vec3 mid = vec3(0.1,0.22,0.45);
        vec3 hor = vec3(0.98,0.6,0.36);
        vec3 low = vec3(0.18,0.14,0.24);
        vec3 c = h > 0.0 ? mix(hor, mid, smoothstep(0.0,0.28,h)) : mix(hor, low, smoothstep(0.0,0.2,-h));
        c = h > 0.28 ? mix(mid, top, smoothstep(0.28,0.85,h)) : c;
        float d = max(0.0, dot(normalize(sun), vP));
        c += vec3(1.0,0.6,0.3) * pow(d, 6.0) * 0.55;   // wide glow
        c += vec3(1.0,0.85,0.6) * pow(d, 60.0) * 0.9;  // halo
        c += vec3(3.0,2.6,2.0) * smoothstep(0.9985, 0.9995, d); // sun disc (blooms)
        gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0); // colours above are sRGB; the renderer works in linear
      }`,
  });
}

function SkyDome() {
  const mat = useMemo(() => skyMaterial(), []);
  return (
    <mesh material={mat}>
      <sphereGeometry args={[480, 64, 32]} />
    </mesh>
  );
}

/** Image-based lighting from the same sky, so the paint reflects the sunset */
function SkyEnvironment() {
  const mat = useMemo(() => skyMaterial(), []);
  return (
    <Environment resolution={256} frames={1}>
      <mesh material={mat} scale={100}>
        <sphereGeometry args={[1, 64, 32]} />
      </mesh>
    </Environment>
  );
}

/** Two condensation trails streaming back from the engines */
function Contrails() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 32;
    const g = c.getContext("2d")!;
    const grd = g.createLinearGradient(0, 0, 256, 0);
    grd.addColorStop(0, "rgba(255,255,255,0)");
    grd.addColorStop(0.75, "rgba(255,255,255,0.35)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 32);
    const v = g.createLinearGradient(0, 0, 0, 32);
    v.addColorStop(0, "rgba(0,0,0,1)");
    v.addColorStop(0.5, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = v;
    g.fillRect(0, 0, 256, 32);
    const t = new THREE.CanvasTexture(c);
    return t;
  }, []);
  return (
    <>
      {[3.9, -3.9].map((z) => (
        <group key={z} position={[-1.5, -1.2, z]}>
          {[0, Math.PI / 2].map((r) => (
            <mesh key={r} position={[-22, 0, 0]} rotation={[r, 0, 0]}>
              <planeGeometry args={[40, 0.9]} />
              <meshBasicMaterial map={tex} transparent opacity={0.45} depthWrite={false} side={THREE.DoubleSide} color="#fff3ea" />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

function Clouds() {
  const tex = useMemo(() => cloudTexture(), []);
  const items = useMemo(
    () =>
      Array.from({ length: 46 }, () => ({
        x: (Math.random() - 0.5) * 320,
        y: -16 - Math.random() * 30 + (Math.random() < 0.25 ? 28 : 0),
        z: (Math.random() - 0.5) * 300,
        s: 30 + Math.random() * 45,
        o: 0.25 + Math.random() * 0.4,
      })),
    [],
  );
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  useFrame((_, dt) => {
    refs.current.forEach((s, i) => {
      if (!s) return;
      s.position.x -= dt * 22 * (0.6 + (i % 5) * 0.1);
      if (s.position.x < -170) s.position.x += 340;
    });
  });
  return (
    <>
      {items.map((c, i) => (
        <sprite key={i} ref={(el) => (refs.current[i] = el)} position={[c.x, c.y, c.z]} scale={[c.s, c.s * 0.55, 1]}>
          <spriteMaterial map={tex} transparent opacity={c.o} depthWrite={false} color="#ffd9c4" fog={false} />
        </sprite>
      ))}
    </>
  );
}

const FW_BURSTS = 10;
const FW_PER = 150;
const FW_COLORS = ["#ffd36b", "#3cd3c0", "#ff5d5d", "#ffffff", "#ff9bd2", "#e0b24a"].map((c) => new THREE.Color(c));

function Fireworks() {
  const tex = useMemo(() => glowTexture(), []);
  const { geo, state } = useMemo(() => {
    const n = FW_BURSTS * FW_PER;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const state = {
      vel: new Float32Array(n * 3),
      origin: new Float32Array(FW_BURSTS * 3),
      age: new Float32Array(FW_BURSTS).fill(99),
      col: Array.from({ length: FW_BURSTS }, () => new THREE.Color()),
      next: 0.5,
    };
    return { geo, state };
  }, []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const pos = geo.attributes.position.array as Float32Array;
    const col = geo.attributes.color.array as Float32Array;
    state.next -= dt;
    if (state.next <= 0) {
      state.next = 0.5 + Math.random() * 1.1;
      const b = state.age.findIndex((a) => a > 2.6);
      if (b >= 0) {
        const ang = Math.random() * Math.PI * 2;
        const R = 120 + Math.random() * 60;
        state.origin.set([Math.cos(ang) * R, 18 + Math.random() * 45, Math.sin(ang) * R], b * 3);
        state.age[b] = 0;
        state.col[b].copy(FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)]);
        const sp = 12 + Math.random() * 10;
        for (let i = 0; i < FW_PER; i++) {
          const k = (b * FW_PER + i) * 3;
          const u = Math.random() * 2 - 1,
            th = Math.random() * Math.PI * 2,
            r = Math.sqrt(1 - u * u);
          const v = sp * (0.8 + Math.random() * 0.25);
          state.vel[k] = r * Math.cos(th) * v;
          state.vel[k + 1] = u * v;
          state.vel[k + 2] = r * Math.sin(th) * v;
          pos[k] = state.origin[b * 3];
          pos[k + 1] = state.origin[b * 3 + 1];
          pos[k + 2] = state.origin[b * 3 + 2];
        }
      }
    }
    for (let b = 0; b < FW_BURSTS; b++) {
      state.age[b] += dt;
      const a = state.age[b];
      const fade = a > 2.6 ? 0 : Math.max(0, 1 - a / 2.6) * (a < 0.08 ? a / 0.08 : 1);
      const c = state.col[b];
      for (let i = 0; i < FW_PER; i++) {
        const k = (b * FW_PER + i) * 3;
        state.vel[k] *= 0.985;
        state.vel[k + 1] = state.vel[k + 1] * 0.985 - 5 * dt;
        state.vel[k + 2] *= 0.985;
        pos[k] += state.vel[k] * dt;
        pos[k + 1] += state.vel[k + 1] * dt;
        pos[k + 2] += state.vel[k + 2] * dt;
        const tw = 0.75 + 0.25 * Math.sin(a * 30 + i);
        col[k] = c.r * fade * tw;
        col[k + 1] = c.g * fade * tw;
        col[k + 2] = c.b * fade * tw;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  });

  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial
        map={tex}
        size={2.4}
        sizeAttenuation
        vertexColors
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

export function SkyScene({ director, hq, view = "plane" }: { director: React.MutableRefObject<Director>; hq: boolean; view?: "plane" | "pilot" }) {
  const plane = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const tmp = useMemo(
    () => ({ from: new THREE.Vector3(), fromLook: new THREE.Vector3(), look: new THREE.Vector3(), captured: -1 }),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const d = director.current;
    if (plane.current) {
      plane.current.position.y = Math.sin(t * 0.7) * 0.6;
      plane.current.rotation.x = Math.sin(t * 0.45) * 0.06;
      plane.current.rotation.z = Math.sin(t * 0.33) * 0.025;
    }
    const py = plane.current?.position.y ?? 0;

    if (d.phase === "flyin") {
      if (tmp.captured !== d.t0) {
        tmp.captured = d.t0;
        tmp.from.copy(camera.position);
        tmp.fromLook.set(0, py, 0);
      }
      const k = easeInOut(Math.min(1, (performance.now() - d.t0) / 1000 / FLYIN_DURATION));
      const target = new THREE.Vector3(2.4, py + 0.45, 1.9);
      camera.position.lerpVectors(tmp.from, target, k);
      tmp.look.lerpVectors(tmp.fromLook, new THREE.Vector3(2.4, py + 0.4, 0), k);
      camera.lookAt(tmp.look);
      (camera as THREE.PerspectiveCamera).fov = 45 - 10 * k;
      camera.updateProjectionMatrix();
      return;
    }
    // test hook: window.__vnaSkyCam = { pos: [x, y, z], look: [x, y, z] } (plane coordinates)
    const dbg = (window as unknown as { __vnaSkyCam?: { pos: number[]; look: number[] } }).__vnaSkyCam;
    if (dbg && plane.current) {
      tmp.from.set(dbg.pos[0], dbg.pos[1], dbg.pos[2]);
      plane.current.localToWorld(tmp.from);
      tmp.look.set(dbg.look[0], dbg.look[1], dbg.look[2]);
      plane.current.localToWorld(tmp.look);
      camera.position.copy(tmp.from);
      camera.lookAt(tmp.look);
      (camera as THREE.PerspectiveCamera).fov = 40;
      camera.updateProjectionMatrix();
      return;
    }
    // pilot view: just outside the windscreen, looking at the crew
    if (view === "pilot" && plane.current) {
      const sway = Math.sin(t * 0.25);
      tmp.from.set(11.35, 1.25 + Math.sin(t * 0.33) * 0.05, 0.35 + sway * 0.35);
      plane.current.localToWorld(tmp.from);
      tmp.look.set(8.7, 0.38, 0.0 + sway * 0.08);
      plane.current.localToWorld(tmp.look);
      camera.position.copy(tmp.from);
      camera.lookAt(tmp.look);
      (camera as THREE.PerspectiveCamera).fov = 36;
      camera.updateProjectionMatrix();
      tmp.captured = -1;
      return;
    }
    // slow orbit around the plane
    const a = t * 0.07 + 0.6;
    const R = 31 + Math.sin(t * 0.13) * 5;
    camera.position.set(Math.sin(a) * R, 5 + Math.sin(t * 0.21) * 4, Math.cos(a) * R);
    camera.lookAt(0, py, 0);
    (camera as THREE.PerspectiveCamera).fov = 45;
    camera.updateProjectionMatrix();
  });

  return (
    <>
      <SkyDome />
      {hq && <SkyEnvironment />}
      <Stars radius={300} depth={60} count={3500} factor={6} saturation={0} fade speed={0.6} />
      <hemisphereLight args={["#bcd7ff", "#5b4a6b", hq ? 0.55 : 1.0]} />
      <SunLight hq={hq} />
      <directionalLight position={[40, 60, 50]} intensity={0.6} color="#d9e6ff" />
      <ambientLight intensity={0.15} />
      <Clouds />
      <Fireworks />
      <group ref={plane}>
        <Plane shadows={hq} />
        <Contrails />
      </group>
    </>
  );
}

function SunLight({ hq }: { hq: boolean }) {
  const ref = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    const l = ref.current;
    if (!l) return;
    const cam = l.shadow.camera as THREE.OrthographicCamera;
    cam.left = cam.bottom = -16;
    cam.right = cam.top = 16;
    cam.near = 1;
    cam.far = 140;
    cam.updateProjectionMatrix();
  }, []);
  return (
    <directionalLight
      ref={ref}
      position={SUN_DIR.clone().multiplyScalar(60).toArray()}
      intensity={hq ? 3.2 : 2.4}
      color="#ffd2a1"
      castShadow={hq}
      shadow-mapSize-width={4096}
      shadow-mapSize-height={4096}
      shadow-bias={-0.0003}
      shadow-normalBias={0.04}
    />
  );
}
