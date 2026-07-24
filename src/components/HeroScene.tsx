"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import type { Group } from "three";
import { NodeBox } from "./three/NodeBox";
import { Wire } from "./three/Wire";

const TREE: Array<{
  id: string;
  label: string;
  pos: [number, number, number];
  color: string;
  parent?: string;
}> = [
  { id: "doc", label: "#document", pos: [0, 3, 0], color: "#22d3ee" },
  { id: "html", label: "html", pos: [0, 1.7, 0], color: "#22d3ee", parent: "doc" },
  { id: "head", label: "head", pos: [-2.4, 0.4, 0], color: "#a78bfa", parent: "html" },
  { id: "body", label: "body", pos: [2.4, 0.4, 0], color: "#f472b6", parent: "html" },
  { id: "style", label: "style", pos: [-2.4, -0.9, -0.6], color: "#a78bfa", parent: "head" },
  { id: "h1", label: "h1", pos: [0.9, -0.9, 0.5], color: "#f472b6", parent: "body" },
  { id: "p", label: "p", pos: [2.6, -0.9, -0.7], color: "#34d399", parent: "body" },
  { id: "btn", label: "button", pos: [4.2, -0.9, 0.4], color: "#facc15", parent: "body" },
  { id: "txt", label: '"Hello"', pos: [0.9, -2.2, 0], color: "#8b8ba3", parent: "h1" },
];

function byId(id: string) {
  return TREE.find((n) => n.id === id)!;
}

function Tree() {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = clock.elapsedTime * 0.12;
  });
  return (
    <group ref={group} position={[3.4, -0.4, 0]} scale={0.9}>
      {TREE.filter((n) => n.parent).map((n) => (
        <Wire
          key={`w-${n.id}`}
          from={[byId(n.parent!).pos[0], byId(n.parent!).pos[1] - 0.4, byId(n.parent!).pos[2]]}
          to={[n.pos[0], n.pos[1] + 0.4, n.pos[2]]}
        />
      ))}
      {TREE.map((n, i) => (
        <Float key={n.id} speed={1.5} rotationIntensity={0} floatIntensity={0.4} floatingRange={[-0.05, 0.05]}>
          <NodeBox
            position={n.pos}
            label={n.label}
            color={n.color}
            size={[1.5, 0.7, 0.45]}
            highlighted={i === 0}
          />
        </Float>
      ))}
    </group>
  );
}

export function HeroScene() {
  return (
    <div className="absolute inset-0" aria-hidden>
      <Canvas camera={{ position: [0, 1.2, 10.5], fov: 45 }} dpr={[1, 2]}>
        <fog attach="fog" args={["#07070d", 14, 26]} />
        <ambientLight intensity={0.7} />
        <pointLight position={[8, 10, 8]} intensity={120} />
        <pointLight position={[-8, -4, -6]} intensity={50} color="#6366f1" />
        <Tree />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background" />
    </div>
  );
}
