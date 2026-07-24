"use client";

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import type { Group } from "three";

/**
 * A labeled, clickable node — the basic unit of every 3D tree in the museum
 * (DOM nodes, CSS rules, render objects, GPU layers…).
 */
export function NodeBox({
  position,
  label,
  sublabel,
  color = "#22d3ee",
  highlighted = false,
  dimmed = false,
  size = [1.7, 0.8, 0.5],
  onClick,
}: {
  position: [number, number, number];
  label: string;
  sublabel?: string;
  color?: string;
  highlighted?: boolean;
  dimmed?: boolean;
  size?: [number, number, number];
  onClick?: () => void;
}) {
  const group = useRef<Group>(null);
  const [hovered, setHovered] = useState(false);

  useFrame(({ clock }) => {
    if (!group.current) return;
    const target = highlighted
      ? 1.12 + Math.sin(clock.elapsedTime * 4) * 0.03
      : hovered
        ? 1.06
        : 1;
    const s = group.current.scale;
    s.setScalar(s.x + (target - s.x) * 0.15);
  });

  const opacity = dimmed ? 0.25 : 1;

  return (
    <group
      ref={group}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = onClick ? "pointer" : "default";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "default";
      }}
    >
      <RoundedBox args={size} radius={0.09} smoothness={3}>
        <meshStandardMaterial
          color={highlighted ? color : "#181828"}
          emissive={color}
          emissiveIntensity={highlighted ? 0.9 : hovered ? 0.45 : 0.18}
          transparent
          opacity={opacity}
          roughness={0.35}
          metalness={0.2}
        />
      </RoundedBox>
      <Text
        position={[0, sublabel ? 0.08 : 0, size[2] / 2 + 0.01]}
        fontSize={0.22}
        color={highlighted ? "#0a0a12" : "#e8e8f2"}
        anchorX="center"
        anchorY="middle"
        maxWidth={size[0] * 0.9}
        fillOpacity={opacity}
      >
        {label}
      </Text>
      {sublabel && (
        <Text
          position={[0, -0.2, size[2] / 2 + 0.01]}
          fontSize={0.13}
          color={highlighted ? "#0a0a12" : "#8b8ba3"}
          anchorX="center"
          anchorY="middle"
          maxWidth={size[0] * 0.9}
          fillOpacity={opacity}
        >
          {sublabel}
        </Text>
      )}
    </group>
  );
}
