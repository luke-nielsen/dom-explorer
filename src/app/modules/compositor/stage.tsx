"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import type { Group, Mesh, MeshStandardMaterial } from "three";
import { Scene } from "@/components/three/Scene";
import {
  COMP_LAYERS,
  LAYER_REASONS,
  compFrame,
  type CardAnim,
  type CompLayer,
  type LaneBlock,
} from "./sim";

/* ------------------------------------------------------------------ */
/* 3D pieces                                                           */
/* ------------------------------------------------------------------ */

function LayerPlane({
  layer,
  z,
  yOffset = 0,
  cardAnim = "none",
  highlighted,
  dimmed,
  showQuad,
  onClick,
  children,
}: {
  layer: CompLayer;
  z: number;
  yOffset?: number;
  cardAnim?: CardAnim;
  highlighted?: boolean;
  dimmed?: boolean;
  showQuad?: boolean;
  onClick?: () => void;
  children?: React.ReactNode;
}) {
  const group = useRef<Group>(null);
  const inner = useRef<Group>(null);
  const mat = useRef<MeshStandardMaterial>(null);
  const quad = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (group.current) {
      const p = group.current.position;
      p.z += (z - p.z) * 0.08;
      p.y += (layer.y + yOffset - p.y) * 0.08;
    }
    if (inner.current) {
      const g = inner.current;
      if (cardAnim === "spin") {
        g.rotation.z = t * 1.6;
        g.rotation.y += (0.25 * Math.sin(t) - g.rotation.y) * 0.1;
        g.scale.x += (1 - g.scale.x) * 0.1;
      } else if (cardAnim === "width") {
        // stepped time → visibly janky updates (~3 changes per second)
        const stepped = Math.floor(t * 3) / 3;
        g.scale.x = 1 + 0.45 * (0.5 + 0.5 * Math.sin(stepped * 2.4));
        g.rotation.z += (0 - g.rotation.z) * 0.2;
        g.rotation.y += (0 - g.rotation.y) * 0.2;
      } else if (cardAnim === "scale") {
        g.scale.x = 1 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.4));
        g.rotation.z += (0 - g.rotation.z) * 0.2;
        g.rotation.y += (0 - g.rotation.y) * 0.2;
      } else {
        g.rotation.z += (0 - g.rotation.z) * 0.1;
        g.rotation.y += (0 - g.rotation.y) * 0.1;
        g.scale.x += (1 - g.scale.x) * 0.1;
      }
    }
    if (mat.current) {
      const baseO = dimmed ? 0.15 : 0.92;
      const fade = cardAnim === "fade" ? 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3)) : 1;
      mat.current.opacity += (baseO * fade - mat.current.opacity) * 0.12;
      const targetE = highlighted ? 0.8 : 0.2;
      mat.current.emissiveIntensity += (targetE - mat.current.emissiveIntensity) * 0.1;
    }
    if (quad.current) {
      quad.current.visible = !!showQuad;
      if (showQuad) quad.current.rotation.z = 0;
    }
  });

  return (
    <group ref={group} position={[layer.x, layer.y, 0]}>
      <group
        ref={inner}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "default";
        }}
      >
        <RoundedBox args={[layer.w, layer.h, 0.05]} radius={0.03} smoothness={2}>
          <meshStandardMaterial
            ref={mat}
            color={highlighted ? layer.color : "#131322"}
            emissive={layer.color}
            emissiveIntensity={0.2}
            transparent
            opacity={0.92}
            roughness={0.4}
            metalness={0.15}
          />
        </RoundedBox>
        <mesh ref={quad} visible={false}>
          <boxGeometry args={[layer.w * 1.04, layer.h * 1.08, 0.02]} />
          <meshBasicMaterial color="#60a5fa" wireframe transparent opacity={0.8} />
        </mesh>
        {layer.w > 0.5 && (
          <Text position={[0, 0.08, 0.04]} fontSize={Math.min(0.2, layer.h * 0.28)} color="#e8e8f2" anchorX="center" anchorY="middle" fillOpacity={dimmed ? 0.25 : 1}>
            {layer.label}
          </Text>
        )}
        {layer.w > 0.5 && (
          <Text position={[0, -0.12, 0.04]} fontSize={Math.min(0.11, layer.h * 0.16)} color="#8b8ba3" anchorX="center" anchorY="middle" fillOpacity={dimmed ? 0.25 : 1}>
            {layer.sub}
          </Text>
        )}
        {children}
      </group>
    </group>
  );
}

/** Text stripes that live inside the content layer so they scroll with it. */
function ContentStripes() {
  const rows = [1.15, 0.75, 0.35, -0.05, -0.45, -0.85, -1.25];
  return (
    <group position={[0, 0, 0.035]}>
      {rows.map((y, k) => (
        <mesh key={k} position={[-0.25 + (k % 2) * 0.15, y, 0]}>
          <boxGeometry args={[k % 3 === 2 ? 2.6 : 3.8, 0.14, 0.01]} />
          <meshBasicMaterial color="#334155" transparent opacity={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function ScrollThumb({ scroll }: { scroll: number }) {
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (!mesh.current) return;
    const target = 1.25 - scroll * 1.1;
    mesh.current.position.y += (target - mesh.current.position.y) * 0.1;
  });
  return (
    <mesh ref={mesh} position={[0, 1.25, 0.04]}>
      <boxGeometry args={[0.1, 0.9, 0.02]} />
      <meshBasicMaterial color="#fbbf24" transparent opacity={0.9} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Thread lanes (HTML overlay)                                         */
/* ------------------------------------------------------------------ */

const TONE_COLOR: Record<LaneBlock["tone"], string> = {
  js: "#facc15",
  layout: "#a78bfa",
  paint: "#fb923c",
  raster: "#38bdf8",
  commit: "#60a5fa",
  tick: "#34d399",
  idle: "rgba(255,255,255,0.07)",
};

function Lane({ name, blocks, alert }: { name: string; blocks: LaneBlock[]; alert?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`w-20 shrink-0 text-right font-mono text-[9px] ${alert ? "text-amber-300" : "text-muted"}`}>{name}</span>
      <div className="flex h-5 flex-1 items-center gap-[3px] overflow-hidden rounded border border-line bg-black/40 px-[3px]">
        {blocks.map((b, k) => (
          <motion.div
            key={`${b.label}-${k}`}
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ delay: k * 0.05 }}
            className="flex h-3.5 items-center justify-center overflow-hidden rounded-sm"
            style={{ width: `${b.w}%`, background: TONE_COLOR[b.tone] }}
            title={b.label}
          >
            {b.w > 15 && (
              <span className="truncate px-1 font-mono text-[8px] text-black/80">{b.label}</span>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stage                                                               */
/* ------------------------------------------------------------------ */

export function CompositorStage({ index, highlight }: { index: number; highlight?: string[] }) {
  const f = compFrame(index);
  const [sel, setSel] = useState<CompLayer | null>(null);

  return (
    <div className="relative h-full w-full">
      <Scene camera={[4.2, 2.4, 9.5]}>
        {COMP_LAYERS.map((l) => (
          <LayerPlane
            key={l.id}
            layer={l}
            z={f.z[l.id]}
            yOffset={l.id === "content" ? f.scroll : 0}
            cardAnim={l.id === "card" ? f.cardAnim : "none"}
            highlighted={highlight?.includes(l.id)}
            dimmed={f.dimExcept ? !f.dimExcept.includes(l.id) : false}
            showQuad={f.showQuads}
            onClick={() => setSel(l)}
          >
            {l.id === "content" && <ContentStripes />}
            {l.id === "scrollbar" && <ScrollThumb scroll={f.scroll} />}
          </LayerPlane>
        ))}
      </Scene>

      {/* step note */}
      <div className="pointer-events-none absolute left-3 top-3 z-10">
        <p className="glass px-3 py-1.5 font-mono text-[11px] accent-text">{f.note}</p>
      </div>
      <p className="pointer-events-none absolute right-3 top-3 z-10 hidden text-[10px] text-muted sm:block">
        drag to orbit · click a layer
      </p>

      {/* present flash */}
      <AnimatePresence>
        {f.present && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0.6] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
            className="pointer-events-none absolute inset-2 z-10 rounded-xl"
            style={{ border: "2px solid var(--accent)", boxShadow: "inset 0 0 40px -20px var(--accent), 0 0 24px -8px var(--accent)" }}
          >
            <span className="glass absolute left-1/2 top-4 -translate-x-1/2 px-3 py-1 font-mono text-[11px] accent-text">
              ✓ frame presented @ vsync
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* thread lanes */}
      <AnimatePresence>
        {f.lanes && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="glass absolute inset-x-3 bottom-3 z-10 space-y-1.5 p-2.5"
          >
            <Lane name="main thread" blocks={f.lanes.main} alert={f.lanes.main.some((b) => b.tone !== "idle" && b.tone !== "tick")} />
            <Lane name="compositor" blocks={f.lanes.comp} />
            <p className="pl-[88px] font-mono text-[9px] text-muted">{f.lanes.caption}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* layer detail */}
      <AnimatePresence>
        {sel && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="glass absolute right-3 top-10 z-20 w-60 p-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold" style={{ color: sel.color }}>
                {sel.label}
              </span>
              <button onClick={() => setSel(null)} className="text-muted hover:text-foreground">
                ✕
              </button>
            </div>
            <p className="mt-2 leading-snug text-muted">{LAYER_REASONS[sel.id]}</p>
            <dl className="mt-2 space-y-1 font-mono text-[10px] text-muted">
              <div className="flex justify-between"><dt>texture</dt><dd className="text-foreground">{Math.round(sel.w * 100)}×{Math.round(sel.h * 100)}px</dd></div>
              <div className="flex justify-between"><dt>memory</dt><dd className="text-foreground">{Math.round(sel.w * sel.h * 100 * 100 * 4 / 1024)} KB</dd></div>
              <div className="flex justify-between"><dt>z-order</dt><dd className="text-foreground">{f.z[sel.id]}</dd></div>
            </dl>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
