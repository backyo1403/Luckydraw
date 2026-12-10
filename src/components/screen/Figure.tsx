"use client";

import { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { characterParts, geometry, localMatrix, material, SEATED, Skeleton, type Bone, type CharacterSpec, type Pose } from "./character";
import { seatFabricTexture } from "./textures";

export type FigureHandle = {
  /** pose the character (positions are in the parent's space) */
  apply: (p: Pose) => void;
  /** world position of a bone */
  boneWorld: (b: Bone, out: THREE.Vector3) => THREE.Vector3;
  group: THREE.Group | null;
};

/** One animatable character, built from its separate body / clothing / hair meshes. */
export const Figure = forwardRef<FigureHandle, { spec: CharacterSpec; pose?: Pose; shadows?: boolean }>(function Figure({ spec, pose, shadows }, ref) {
  const parts = useMemo(() => characterParts(spec), [spec]);
  const locals = useMemo(() => parts.map((p) => localMatrix(p)), [parts]);
  const skeleton = useMemo(() => new Skeleton(), []);
  const group = useRef<THREE.Group>(null);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const mats = useMemo(() => {
    const m = new Map<string, THREE.Material>();
    return parts.map((p) => {
      const key = `${p.mat}|${p.color}`;
      let mm = m.get(key);
      if (!mm) {
        mm = material(p.mat).clone();
        if (!p.mat.startsWith("face_")) (mm as THREE.MeshStandardMaterial).color.set(p.color);
        m.set(key, mm);
      }
      return mm;
    });
  }, [parts]);

  const apply = (p: Pose) => {
    skeleton.apply(p);
    const seated = (p.hipL + p.hipR) / 2 > 0.8;
    parts.forEach((part, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      mesh.visible = !part.when || (part.when === "seated") === seated;
      mesh.matrix.multiplyMatrices(skeleton.bones[part.bone].matrixWorld, locals[i]);
      mesh.matrixWorldNeedsUpdate = true;
    });
  };

  useImperativeHandle(ref, () => ({
    apply,
    boneWorld: (b, out) => {
      out.setFromMatrixPosition(skeleton.bones[b].matrixWorld);
      if (group.current) out.applyMatrix4(group.current.matrixWorld);
      return out;
    },
    group: group.current,
  }));

  useLayoutEffect(() => apply(pose ?? SEATED));

  return (
    <group ref={group}>
      {parts.map((p, i) => (
        <mesh
          key={i}
          ref={(m) => {
            meshes.current[i] = m;
          }}
          matrixAutoUpdate={false}
          geometry={geometry(p.geo)}
          material={mats[i]}
          castShadow={shadows && !p.mat.startsWith("face_")}
          receiveShadow={shadows}
          frustumCulled={false}
        />
      ))}
    </group>
  );
});

/** A single economy seat, same design as in the cabin (for the check-in preview). */
export function SingleSeat({ shadows }: { shadows?: boolean }) {
  const m = useMemo(() => {
    const fabric = new THREE.MeshStandardMaterial({ map: seatFabricTexture(), roughness: 0.88 });
    const shell = new THREE.MeshStandardMaterial({ color: "#d9dcdf", roughness: 0.45 });
    const pad = new THREE.MeshStandardMaterial({ color: "#3a3f45", roughness: 0.6 });
    const metal = new THREE.MeshStandardMaterial({ color: "#b5bcc2", roughness: 0.35, metalness: 0.7 });
    return { fabric, shell, pad, metal };
  }, []);
  const g = useMemo(
    () => ({
      cushion: new RoundedBoxGeometry(0.46, 0.13, 0.5, 3, 0.045),
      back: new RoundedBoxGeometry(0.46, 0.76, 0.12, 3, 0.045),
      head: new RoundedBoxGeometry(0.43, 0.22, 0.14, 3, 0.055),
      shell: new RoundedBoxGeometry(0.48, 1.02, 0.05, 2, 0.02),
      armPad: new RoundedBoxGeometry(0.065, 0.055, 0.44, 2, 0.02),
      armSide: new RoundedBoxGeometry(0.05, 0.22, 0.36, 2, 0.015),
      leg: new THREE.BoxGeometry(0.035, 0.36, 0.42),
    }),
    [],
  );
  const S = { castShadow: shadows, receiveShadow: shadows };
  return (
    <group>
      <mesh geometry={g.cushion} material={m.fabric} position={[0, 0.45, -0.02]} {...S} />
      <mesh geometry={g.back} material={m.fabric} position={[0, 0.88, 0.27]} rotation={[0.1, 0, 0]} {...S} />
      <mesh geometry={g.head} material={m.fabric} position={[0, 1.3, 0.315]} rotation={[0.1, 0, 0]} {...S} />
      <mesh geometry={g.shell} material={m.shell} position={[0, 0.93, 0.355]} rotation={[0.1, 0, 0]} {...S} />
      {[-0.28, 0.28].map((x) => (
        <group key={x}>
          <mesh geometry={g.armPad} material={m.pad} position={[x, 0.665, -0.03]} {...S} />
          <mesh geometry={g.armSide} material={m.shell} position={[x, 0.53, 0]} {...S} />
        </group>
      ))}
      {[-0.17, 0.17].map((x) => (
        <mesh key={x} geometry={g.leg} material={m.metal} position={[x, 0.19, 0]} {...S} />
      ))}
    </group>
  );
}
