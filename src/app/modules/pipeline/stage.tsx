"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { Vector3, type Mesh } from "three";
import { Scene } from "@/components/three/Scene";
import { NodeBox } from "@/components/three/NodeBox";
import { Wire } from "@/components/three/Wire";
import { EDGES, NODES, NODE_BY_ID, type PipeFrame, type PipeNode, type Station } from "./data";

/* ------------------------------------------------------------------ */
/* Visibility & styling logic (pure functions of the frame)           */
/* ------------------------------------------------------------------ */

function nodeVisible(n: PipeNode, f: PipeFrame): boolean {
  switch (n.id) {
    case "r-before":
      return f.showRender && f.showBefore;
    case "r-body":
    case "r-h1":
    case "r-div":
      return f.showRender;
    case "pc1":
    case "pc2":
      return f.paintCount >= 2;
    case "pc3":
    case "pc4":
      return f.paintCount >= 4;
    case "layer-root":
    case "layer-div":
      return f.showLayers;
    case "frame":
      return f.showFrame;
    default:
      return true;
  }
}

function nodeSublabel(n: PipeNode, f: PipeFrame): string | undefined {
  if (n.stations.includes("layout") && n.geom) {
    const annotated = f.geomCount === 4 || (f.geomCount >= 1 && n.id === "r-body");
    if (annotated) return n.geom;
    return undefined;
  }
  return n.sublabel;
}

function nodeDimmed(n: PipeNode, f: PipeFrame): boolean {
  if (f.highlight?.includes(n.id)) return false;
  if (f.dropped && (n.id === "dom-head" || n.id === "dom-p")) return true;
  if (f.lit.length === 0) return false;
  return !n.stations.some((s) => f.lit.includes(s));
}

/* ------------------------------------------------------------------ */
/* Traveling pulse                                                    */
/* ------------------------------------------------------------------ */

function Pulse({ target }: { target: [number, number, number] | null }) {
  const ref = useRef<Mesh>(null);
  const goal = useMemo(() => new Vector3(), []);
  useFrame(({ clock }, delta) => {
    const m = ref.current;
    if (!m) return;
    if (target) goal.set(target[0], target[1] + 0.05, target[2] + 0.55);
    m.position.lerp(goal, Math.min(1, delta * 3.2));
    const wanted = target ? 1 + Math.sin(clock.elapsedTime * 5) * 0.2 : 0;
    const s = m.scale.x + (wanted - m.scale.x) * 0.12;
    m.scale.setScalar(Math.max(0.0001, s));
  });
  return (
    <mesh ref={ref} position={[0, 7, 1]}>
      <sphereGeometry args={[0.16, 24, 24]} />
      <meshStandardMaterial
        color="#f472b6"
        emissive="#f472b6"
        emissiveIntensity={3.5}
        transparent
        opacity={0.9}
      />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Station labels                                                     */
/* ------------------------------------------------------------------ */

interface StationLabel {
  stations: Station[];
  label: string;
  pos: [number, number, number];
  anchorX?: "left" | "center";
}

const STATION_LABELS: StationLabel[] = [
  { stations: ["dom"], label: "① DOM", pos: [-3.4, 7.7, 0] },
  { stations: ["cssom"], label: "① CSSOM", pos: [3.4, 7.7, 0] },
  { stations: ["render"], label: "② STYLE → RENDER TREE", pos: [-7.2, 3.6, 0], anchorX: "left" },
  { stations: ["layout"], label: "③ LAYOUT", pos: [-7.2, 2.7, 0], anchorX: "left" },
  { stations: ["paint"], label: "④ PAINT · DISPLAY LIST", pos: [-7.2, 0.4, 0], anchorX: "left" },
  { stations: ["composite"], label: "⑤ COMPOSITE · GPU", pos: [-7.2, -1.7, 0], anchorX: "left" },
];

/* ------------------------------------------------------------------ */
/* 3D contents                                                        */
/* ------------------------------------------------------------------ */

function PipelineScene({
  frame,
  accent,
  onSelect,
}: {
  frame: PipeFrame;
  accent: string;
  onSelect: (id: string) => void;
}) {
  const visible = useMemo(
    () => new Set(NODES.filter((n) => nodeVisible(n, frame)).map((n) => n.id)),
    [frame],
  );

  return (
    <group>
      {STATION_LABELS.map((s) => {
        const lit = frame.lit.length === 0 || s.stations.some((st) => frame.lit.includes(st));
        return (
          <Text
            key={s.label}
            position={s.pos}
            fontSize={0.3}
            color={lit && frame.lit.length > 0 ? accent : lit ? "#8b8ba3" : "#3a3a55"}
            anchorX={s.anchorX ?? "center"}
            anchorY="middle"
            letterSpacing={0.08}
          >
            {s.label}
          </Text>
        );
      })}

      {EDGES.map((e) => {
        if (!visible.has(e.from) || !visible.has(e.to)) return null;
        const from = NODE_BY_ID[e.from];
        const to = NODE_BY_ID[e.to];
        const active = frame.activeWires.includes(e.group);
        return (
          <Wire
            key={e.id}
            from={from.pos}
            to={to.pos}
            active={active}
            activeColor={to.color}
          />
        );
      })}

      {NODES.map((n) => {
        if (!visible.has(n.id)) return null;
        const dropped = frame.dropped && (n.id === "dom-head" || n.id === "dom-p");
        return (
          <group key={n.id}>
            <NodeBox
              position={n.pos}
              label={n.label}
              sublabel={nodeSublabel(n, frame)}
              color={n.color}
              size={n.size}
              highlighted={frame.highlight?.includes(n.id) ?? false}
              dimmed={nodeDimmed(n, frame)}
              onClick={() => onSelect(n.id)}
            />
            {dropped && (
              <Text
                position={[n.pos[0] + (n.size?.[0] ?? 1.7) / 2 + 0.25, n.pos[1] + 0.2, n.pos[2]]}
                fontSize={0.34}
                color="#f87171"
                anchorX="center"
                anchorY="middle"
              >
                ✕
              </Text>
            )}
          </group>
        );
      })}

      <Pulse target={frame.pulse} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* HTML overlays                                                      */
/* ------------------------------------------------------------------ */

const LEGEND: { station: Station[]; label: string; color: string }[] = [
  { station: ["dom", "cssom"], label: "1 · DOM + CSSOM", color: "#22d3ee" },
  { station: ["render"], label: "2 · Render tree", color: "#f472b6" },
  { station: ["layout"], label: "3 · Layout", color: "#f472b6" },
  { station: ["paint"], label: "4 · Paint", color: "#fb923c" },
  { station: ["composite"], label: "5 · Composite", color: "#60a5fa" },
];

function Legend({ frame }: { frame: PipeFrame }) {
  return (
    <div className="pointer-events-none absolute left-3 top-3 z-10 space-y-1">
      {LEGEND.map((l) => {
        const lit = frame.lit.length > 0 && l.station.some((s) => frame.lit.includes(s));
        return (
          <div
            key={l.label}
            className="flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] backdrop-blur transition-all duration-300"
            style={{
              borderColor: lit ? l.color : "rgba(255,255,255,0.1)",
              color: lit ? l.color : "var(--muted)",
              background: lit
                ? `color-mix(in srgb, ${l.color} 12%, rgba(7,7,13,0.7))`
                : "rgba(7,7,13,0.6)",
              boxShadow: lit ? `0 0 14px -4px ${l.color}` : undefined,
            }}
          >
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${lit ? "pulse" : ""}`}
              style={{ background: lit ? l.color : "rgba(255,255,255,0.2)" }}
            />
            {l.label}
          </div>
        );
      })}
      <div className="pt-1 text-[9px] text-muted">drag to orbit · scroll to zoom</div>
    </div>
  );
}

function DetailPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const node = NODE_BY_ID[id];
  if (!node) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8 }}
      className="glass absolute bottom-3 right-3 z-10 w-[280px] p-3"
      style={{ boxShadow: `0 8px 40px -8px rgba(0,0,0,0.8), 0 0 18px -8px ${node.color}` }}
    >
      <div className="mb-1.5 flex items-center justify-between">
        <span className="font-mono text-xs font-semibold" style={{ color: node.color }}>
          {node.label}
          {node.sublabel ? ` · ${node.sublabel}` : ""}
        </span>
        <button onClick={onClose} className="rounded px-1.5 text-xs text-muted hover:bg-white/10">
          ✕
        </button>
      </div>
      {node.geom && (
        <div className="mb-1.5 font-mono text-[10px] text-muted">layout: {node.geom}</div>
      )}
      <p className="text-[11px] leading-relaxed text-foreground/85">{node.info}</p>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Stage                                                              */
/* ------------------------------------------------------------------ */

export function PipelineStage({ frame, accent }: { frame: PipeFrame; accent: string }) {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="relative h-full w-full">
      <Scene camera={[0, 1.6, 16.5]}>
        <PipelineScene
          frame={frame}
          accent={accent}
          onSelect={(id) => setSelected((s) => (s === id ? null : id))}
        />
      </Scene>

      <Legend frame={frame} />

      <AnimatePresence>
        {frame.badge && (
          <motion.div
            key={frame.id}
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute left-1/2 top-3 z-10 -translate-x-1/2 rounded-lg border px-3 py-1.5 font-mono text-[11px] backdrop-blur"
            style={{
              borderColor: frame.badge.color,
              color: frame.badge.color,
              background: "rgba(7,7,13,0.75)",
              boxShadow: `0 0 20px -6px ${frame.badge.color}`,
            }}
          >
            {frame.badge.text}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selected && <DetailPanel id={selected} onClose={() => setSelected(null)} />}
      </AnimatePresence>
    </div>
  );
}
