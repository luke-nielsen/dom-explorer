"use client";

import { Suspense, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

/**
 * Standard exhibit stage: dark fog, museum lighting, orbit controls.
 * Every 3D visualization mounts inside one of these.
 */
export function Scene({
  children,
  camera = [0, 2.5, 11],
  controls = true,
  className = "h-full w-full",
}: {
  children: ReactNode;
  camera?: [number, number, number];
  controls?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <Canvas camera={{ position: camera, fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={["#07070d"]} />
        <fog attach="fog" args={["#07070d", 18, 40]} />
        <ambientLight intensity={0.7} />
        <pointLight position={[8, 10, 8]} intensity={120} color="#ffffff" />
        <pointLight position={[-8, -4, -6]} intensity={40} color="#6366f1" />
        <Suspense fallback={null}>{children}</Suspense>
        {controls && (
          <OrbitControls
            makeDefault
            enableDamping
            dampingFactor={0.08}
            minDistance={4}
            maxDistance={30}
          />
        )}
      </Canvas>
    </div>
  );
}
