"use client";

import { useMemo } from "react";
import { Line } from "@react-three/drei";

/** Curved connector between two nodes, optionally pulsing when active. */
export function Wire({
  from,
  to,
  color = "#3a3a55",
  active = false,
  activeColor,
}: {
  from: [number, number, number];
  to: [number, number, number];
  color?: string;
  active?: boolean;
  activeColor?: string;
}) {
  const points = useMemo(() => {
    const midY = (from[1] + to[1]) / 2;
    return [
      from,
      [from[0], midY, from[2]] as [number, number, number],
      [to[0], midY, to[2]] as [number, number, number],
      to,
    ];
  }, [from, to]);

  return (
    <Line
      points={points}
      color={active ? (activeColor ?? "#ffffff") : color}
      lineWidth={active ? 2.5 : 1.2}
      transparent
      opacity={active ? 1 : 0.6}
    />
  );
}
