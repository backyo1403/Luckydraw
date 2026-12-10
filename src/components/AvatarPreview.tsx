"use client";

import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, PresentationControls } from "@react-three/drei";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Avatar } from "@/lib/avatar";
import type { Title } from "@/lib/names";
import { Figure, SingleSeat } from "./screen/Figure";

function Env() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.6;
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** Live 3D preview of the guest's avatar, seated like in the cabin. Drag to turn. */
export default function AvatarPreview({ title, avatar }: { title: Title; avatar: Avatar }) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 1.05, -3.15], fov: 30, near: 0.1, far: 20 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.74, 0)}
      gl={{ antialias: true, alpha: true }}
      style={{ touchAction: "pan-y" }}
    >
      <Env />
      <ambientLight intensity={0.4} />
      <directionalLight position={[-1.5, 3, -2.5]} intensity={2.2} color="#fff4e6" />
      <directionalLight position={[2, 1.5, 1]} intensity={0.8} color="#bfe3ff" />
      <PresentationControls global={false} snap polar={[-0.15, 0.2]} azimuth={[-0.9, 0.9]} speed={1.4}>
        <group rotation={[0, 0.35, 0]} position={[0, -0.05, 0]}>
          <SingleSeat />
          <Figure spec={{ title, avatar }} />
        </group>
      </PresentationControls>
      <ContactShadows position={[0, -0.04, 0]} opacity={0.45} scale={2.4} blur={2.4} far={1.2} />
    </Canvas>
  );
}
