"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import type { Group, MeshStandardMaterial } from "three";
import { Scene } from "@/components/three/Scene";
import {
  blockFrame,
  flexFrame,
  gridFrame,
  positionFrame,
  stackFrame,
  type VizBox,
  type Slab,
} from "./sim";

/* ------------------------------------------------------------------ */
/* Shared 2D bits                                                      */
/* ------------------------------------------------------------------ */

const spring = { type: "spring", stiffness: 170, damping: 24 } as const;

function hexA(hex: string, a: number) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function Box2D({
  box,
  highlighted,
  onClick,
}: {
  box: VizBox;
  highlighted?: boolean;
  onClick?: (b: VizBox) => void;
}) {
  return (
    <motion.div
      layout={false}
      initial={{ opacity: 0, scale: 0.9, left: box.x, top: box.y, width: box.w, height: box.h }}
      animate={{ opacity: box.ghost ? 0.35 : box.dim ? 0.35 : 1, scale: 1, left: box.x, top: box.y, width: box.w, height: box.h }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={spring}
      onClick={() => onClick?.(box)}
      className={`absolute flex cursor-pointer items-center justify-center rounded-md text-[11px] font-medium ${highlighted ? "pulse" : ""}`}
      style={{
        background: box.ghost ? "transparent" : hexA(box.color, 0.16),
        border: `1.5px ${box.ghost ? "dashed" : "solid"} ${hexA(box.color, highlighted ? 1 : 0.65)}`,
        color: box.ghost ? hexA(box.color, 0.8) : "#e8e8f2",
        boxShadow: highlighted ? `0 0 18px -4px ${box.color}` : undefined,
        zIndex: box.ghost ? 1 : 2,
      }}
    >
      <span className="px-1 text-center leading-tight">{box.label}</span>
      {box.note && (
        <span
          className="pointer-events-none absolute -top-2 right-1 -translate-y-full whitespace-nowrap rounded border border-line bg-black/70 px-1.5 py-0.5 font-mono text-[9px]"
          style={{ color: box.color }}
        >
          {box.note}
        </span>
      )}
    </motion.div>
  );
}

function DetailPanel({ box, onClose }: { box: VizBox | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {box && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="glass absolute right-3 top-3 z-20 w-52 p-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold" style={{ color: box.color }}>
              {box.label}
            </span>
            <button onClick={onClose} className="text-muted hover:text-foreground">
              ✕
            </button>
          </div>
          <dl className="mt-2 space-y-1 font-mono text-[11px] text-muted">
            <div className="flex justify-between"><dt>x</dt><dd className="text-foreground">{Math.round(box.x)}px</dd></div>
            <div className="flex justify-between"><dt>y</dt><dd className="text-foreground">{Math.round(box.y)}px</dd></div>
            <div className="flex justify-between"><dt>width</dt><dd className="text-foreground">{Math.round(box.w)}px</dd></div>
            <div className="flex justify-between"><dt>height</dt><dd className="text-foreground">{Math.round(box.h)}px</dd></div>
            {box.note && <div className="pt-1 text-[10px] normal-case">{box.note}</div>}
          </dl>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function StageFrame({ children, caption }: { children: React.ReactNode; caption?: string }) {
  return (
    <div className="museum-bg relative flex h-full w-full items-center justify-center overflow-auto p-6">
      <div className="relative">
        {children}
        {caption && (
          <p className="mt-3 text-center font-mono text-[11px] text-muted">{caption}</p>
        )}
      </div>
    </div>
  );
}

function Sweep({ y, label, width }: { y: number; label: string; width: number }) {
  return (
    <motion.div
      initial={false}
      animate={{ top: y }}
      transition={spring}
      className="pointer-events-none absolute left-0 z-10"
      style={{ width }}
    >
      <div
        className="h-[3px] w-full rounded-full"
        style={{ background: "linear-gradient(90deg, transparent, var(--accent), transparent)", boxShadow: "0 0 12px var(--accent)" }}
      />
      <motion.div
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ repeat: Infinity, duration: 1.4 }}
        className="mt-1 w-max rounded border border-line bg-black/70 px-1.5 py-0.5 font-mono text-[10px]"
        style={{ color: "var(--accent)" }}
      >
        ⟳ {label}
      </motion.div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Block stage                                                         */
/* ------------------------------------------------------------------ */

export function BlockStage({ index, highlight }: { index: number; highlight?: string[] }) {
  const f = blockFrame(index);
  const [sel, setSel] = useState<VizBox | null>(null);
  const H = f.containerH ?? 260;

  return (
    <StageFrame caption="containing block · width: 360px">
      <DetailPanel box={sel} onClose={() => setSel(null)} />
      <motion.div
        animate={{ height: H }}
        transition={spring}
        className="relative"
        style={{
          width: 360,
          border: "1.5px solid rgba(255,255,255,0.25)",
          borderBottom: f.containerH === null ? "1.5px dashed rgba(255,255,255,0.35)" : "1.5px solid rgba(255,255,255,0.25)",
          borderRadius: 8,
          background: "rgba(255,255,255,0.02)",
        }}
      >
        <AnimatePresence>
          {f.boxes.map((b) => (
            <Box2D key={b.id} box={b} highlighted={highlight?.includes(b.id)} onClick={setSel} />
          ))}
          {f.strips.map((s) => (
            <motion.div
              key={s.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, top: s.y, height: s.h }}
              exit={{ opacity: 0 }}
              transition={spring}
              className="absolute left-0 w-full"
              style={{
                background: `repeating-linear-gradient(45deg, ${hexA(s.color, 0.25)} 0 6px, transparent 6px 12px)`,
              }}
            >
              <span
                className="absolute left-full top-1/2 ml-2 w-max -translate-y-1/2 font-mono text-[10px]"
                style={{ color: s.color }}
              >
                {s.label}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
        {f.sweep && <Sweep y={f.sweep.y} label={f.sweep.label} width={360} />}
        {f.showDims &&
          f.boxes.map((b) => (
            <motion.span
              key={`dim-${b.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute font-mono text-[9px] text-muted"
              style={{ left: b.x + 4, top: b.y + 2 }}
            >
              {Math.round(b.w)}×{Math.round(b.h)} @ ({b.x},{b.y})
            </motion.span>
          ))}
        {f.containerH !== null && (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute -right-2 top-1/2 translate-x-full -translate-y-1/2 font-mono text-[10px] accent-text"
          >
            height: {f.containerH}px
          </motion.span>
        )}
      </motion.div>
    </StageFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Flex stage                                                          */
/* ------------------------------------------------------------------ */

export function FlexStage({
  index,
  highlight,
  growB,
  setGrowB,
}: {
  index: number;
  highlight?: string[];
  growB: number;
  setGrowB: (n: number) => void;
}) {
  const f = flexFrame(index, growB);
  const [sel, setSel] = useState<VizBox | null>(null);

  return (
    <StageFrame caption={f.containerLabel}>
      <DetailPanel box={sel} onClose={() => setSel(null)} />
      <motion.div
        animate={{ width: f.containerW }}
        transition={spring}
        className="relative"
        style={{
          height: f.containerH,
          border: "1.5px solid rgba(255,255,255,0.25)",
          borderRadius: 8,
          background: "rgba(255,255,255,0.02)",
        }}
      >
        <AnimatePresence>
          {f.items.map((it) => (
            <motion.div
              key={it.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1, left: it.x, top: it.y, width: it.w, height: it.h }}
              exit={{ opacity: 0 }}
              transition={spring}
              onClick={() => setSel({ id: it.id, label: `item ${it.label}`, x: it.x, y: it.y, w: it.w, h: it.h, color: it.color })}
              className={`absolute flex cursor-pointer items-center justify-center rounded-md text-sm font-semibold ${highlight?.includes(it.id) ? "pulse" : ""}`}
              style={{
                background: hexA(it.color, 0.16),
                border: `1.5px solid ${hexA(it.color, highlight?.includes(it.id) ? 1 : 0.65)}`,
                boxShadow: highlight?.includes(it.id) ? `0 0 18px -4px ${it.color}` : undefined,
              }}
            >
              {it.label}
              {it.badge && (
                <motion.span
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded border border-line bg-black/70 px-1.5 py-0.5 font-mono text-[9px]"
                  style={{ color: it.color }}
                >
                  {it.badge}
                </motion.span>
              )}
            </motion.div>
          ))}
          {f.free && (
            <motion.div
              key="free"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, left: Math.min(f.free.x, f.free.x + f.free.w), width: Math.abs(f.free.w) }}
              exit={{ opacity: 0 }}
              className="absolute top-0 h-full"
              style={{
                background: f.free.negative
                  ? "repeating-linear-gradient(45deg, rgba(248,113,113,0.2) 0 6px, transparent 6px 12px)"
                  : "repeating-linear-gradient(45deg, rgba(52,211,153,0.18) 0 6px, transparent 6px 12px)",
                border: `1px dashed ${f.free.negative ? "#f87171" : "#34d399"}`,
                borderRadius: 6,
              }}
            >
              <span
                className="absolute -bottom-2 left-1/2 w-max -translate-x-1/2 translate-y-full font-mono text-[10px]"
                style={{ color: f.free.negative ? "#f87171" : "#34d399" }}
              >
                {f.free.label}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
        {f.sweep && (
          <motion.div
            initial={{ left: 0, opacity: 0 }}
            animate={{ left: [0, f.containerW - 4, 0], opacity: 1 }}
            transition={{ left: { repeat: Infinity, duration: 2.6, ease: "easeInOut" } }}
            className="pointer-events-none absolute top-0 h-full w-[3px] rounded-full"
            style={{ background: "var(--accent)", boxShadow: "0 0 12px var(--accent)" }}
          />
        )}
        {f.sweep && (
          <span className="absolute -top-2 left-0 -translate-y-full font-mono text-[10px] accent-text">
            ⟳ {f.sweep.label}
          </span>
        )}
      </motion.div>

      {f.mathLabel && (
        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-8 text-center font-mono text-[11px] accent-text"
        >
          {f.mathLabel}
        </motion.p>
      )}

      <AnimatePresence>
        {f.showSlider && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="glass mx-auto mt-6 flex w-max items-center gap-3 px-4 py-2 text-xs"
          >
            <span className="text-muted">B&apos;s flex-grow:</span>
            <input
              type="range"
              min={0}
              max={6}
              step={1}
              value={growB}
              onChange={(e) => setGrowB(Number(e.target.value))}
              className="accent-[var(--accent)]"
              aria-label="flex-grow of item B"
            />
            <span className="w-4 font-mono accent-text">{growB}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </StageFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Grid stage                                                          */
/* ------------------------------------------------------------------ */

const GRID_GAP = 8;

export function GridStage({ index, highlight }: { index: number; highlight?: string[] }) {
  const f = gridFrame(index);
  const [sel, setSel] = useState<VizBox | null>(null);
  const colX = (line: number) => {
    let x = 0;
    for (let c = 0; c < line - 1; c++) x += f.cols[c] + GRID_GAP;
    return x;
  };
  const rowY = (line: number) => {
    let y = 0;
    for (let r = 0; r < line - 1; r++) y += (f.rows[r] ?? 0) + GRID_GAP;
    return y;
  };
  const totalH = f.rows.length ? f.rows.reduce((a, b) => a + b, 0) + GRID_GAP * (f.rows.length - 1) : 150;

  return (
    <StageFrame caption={f.note ?? "display: grid · 360px"}>
      <DetailPanel box={sel} onClose={() => setSel(null)} />
      <motion.div
        animate={{ height: totalH }}
        transition={spring}
        className="relative"
        style={{ width: 360, border: "1.5px solid rgba(255,255,255,0.25)", borderRadius: 8, background: "rgba(255,255,255,0.02)" }}
      >
        {/* track shading */}
        {f.cols.map((w, k) =>
          w > 0 ? (
            <motion.div
              key={`col-${k}`}
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: w, opacity: 1, left: colX(k + 1) }}
              transition={spring}
              className="absolute top-0 h-full"
              style={{
                background: f.shadeCol === k ? "rgba(52,211,153,0.14)" : "rgba(255,255,255,0.035)",
                borderLeft: "1px dashed rgba(255,255,255,0.15)",
                borderRight: "1px dashed rgba(255,255,255,0.15)",
              }}
            >
              <span className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full font-mono text-[10px] text-muted">
                {k === 0 ? "80px" : k === 1 ? "1fr→88" : "2fr→176"}
              </span>
            </motion.div>
          ) : null,
        )}
        {/* line numbers */}
        {f.showLines && (
          <>
            {[1, 2, 3, 4].map((l) => (
              <motion.span
                key={`cl-${l}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute -bottom-1 h-5 w-4 translate-y-full text-center font-mono text-[10px] accent-text"
                style={{ left: (l === 4 ? 360 : colX(l)) - 8 }}
              >
                {l}
              </motion.span>
            ))}
            {[1, 2, 3].map((l) => (
              <motion.span
                key={`rl-${l}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute -left-2 -translate-x-full font-mono text-[10px] accent-text"
                style={{ top: (l === 3 ? totalH : rowY(l)) - 7 }}
              >
                {l}
              </motion.span>
            ))}
          </>
        )}
        {/* items */}
        <AnimatePresence>
          {f.items.map((it) => {
            const x = colX(it.col);
            const y = rowY(it.row);
            let w = 0;
            for (let c = it.col - 1; c < it.col - 1 + it.colSpan; c++) w += f.cols[c];
            w += GRID_GAP * (it.colSpan - 1);
            const h = f.rows[it.row - 1] ?? 40;
            const cw = it.center ? 90 : w;
            const ch = it.center ? 36 : h;
            const cx = it.center ? x + (w - cw) / 2 : x;
            const cy = it.center ? y + (h - ch) / 2 : y;
            return (
              <motion.div
                key={it.id}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1, left: cx, top: cy, width: cw, height: ch }}
                exit={{ opacity: 0 }}
                transition={spring}
                onClick={() => setSel({ id: it.id, label: it.label, x: cx, y: cy, w: cw, h: ch, color: it.color, note: `grid-area ${it.row}/${it.col}/${it.row + it.rowSpan}/${it.col + it.colSpan}` })}
                className={`absolute z-10 flex cursor-pointer items-center justify-center rounded-md text-[11px] font-medium ${highlight?.includes(it.id) ? "pulse" : ""}`}
                style={{
                  background: hexA(it.color, 0.18),
                  border: `1.5px solid ${hexA(it.color, highlight?.includes(it.id) ? 1 : 0.65)}`,
                  boxShadow: highlight?.includes(it.id) ? `0 0 18px -4px ${it.color}` : undefined,
                }}
              >
                {it.label}
              </motion.div>
            );
          })}
        </AnimatePresence>
        {f.frMath && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute -bottom-8 left-1/2 w-max -translate-x-1/2 translate-y-full font-mono text-[11px] accent-text"
          >
            {f.frMath}
          </motion.p>
        )}
      </motion.div>
    </StageFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Position stage                                                      */
/* ------------------------------------------------------------------ */

export function PositionStage({ index, highlight }: { index: number; highlight?: string[] }) {
  const f = positionFrame(index);
  const [sel, setSel] = useState<VizBox | null>(null);
  const stickyStuck = f.stickyState === "stuck";

  return (
    <StageFrame caption={f.note ?? (f.phase === "sticky" ? "position: sticky · top: 0" : "the viewport (320 × 240)")}>
      <DetailPanel box={sel} onClose={() => setSel(null)} />
      <div className="flex items-start gap-4">
        {/* viewport */}
        <div
          className="relative overflow-hidden rounded-lg"
          style={{ width: 320, height: 240, border: "2px solid rgba(255,255,255,0.35)", background: "rgba(255,255,255,0.02)" }}
        >
          {/* scrollable content */}
          <motion.div
            animate={{ y: -f.scrollY }}
            transition={spring}
            className="absolute left-0 top-0 w-full"
            style={{ height: 500 }}
          >
            <AnimatePresence>
              {f.boxes.map((b) => (
                <Box2D key={b.id} box={b} highlighted={highlight?.includes(b.id)} onClick={setSel} />
              ))}
            </AnimatePresence>
            {f.outlineContainer && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="pointer-events-none absolute inset-2 rounded-md"
                style={{ border: "2px dashed var(--accent)" }}
              >
                <span className="absolute -top-1 left-2 -translate-y-full font-mono text-[10px] accent-text">
                  containing block (position: relative)
                </span>
              </motion.div>
            )}
          </motion.div>

          {/* sticky header rendered in viewport coordinates */}
          {f.stickyY !== undefined && (
            <motion.div
              animate={{ top: f.stickyY }}
              transition={spring}
              className={`absolute left-3 z-10 flex h-8 items-center justify-between rounded-md px-3 text-[11px] font-semibold ${highlight?.includes("sticky") ? "pulse" : ""}`}
              style={{
                width: 296,
                background: stickyStuck ? "rgba(52,211,153,0.3)" : "rgba(52,211,153,0.16)",
                border: "1.5px solid rgba(52,211,153,0.9)",
                boxShadow: stickyStuck ? "0 0 18px -4px #34d399" : undefined,
              }}
            >
              <span>Sticky header</span>
              <span className="font-mono text-[9px] accent-text">
                {f.stickyState === "stuck" ? "STUCK top:0" : f.stickyState === "released" ? "RELEASED" : "in flow"}
              </span>
            </motion.div>
          )}

          {/* fixed box in viewport coordinates */}
          <AnimatePresence>
            {f.fixedBox && (
              <motion.div
                key="fixed"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className={`absolute z-10 flex items-center justify-center rounded-md text-[11px] font-medium ${highlight?.includes("pb") ? "pulse" : ""}`}
                style={{
                  left: f.fixedBox.x,
                  top: f.fixedBox.y,
                  width: f.fixedBox.w,
                  height: f.fixedBox.h,
                  background: hexA(f.fixedBox.color, 0.25),
                  border: `1.5px solid ${f.fixedBox.color}`,
                  boxShadow: `0 0 18px -4px ${f.fixedBox.color}`,
                }}
              >
                {f.fixedBox.label}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* scroll gauge */}
        <div className="flex h-[240px] w-8 flex-col items-center">
          <span className="mb-1 font-mono text-[9px] text-muted">scroll</span>
          <div className="relative w-1.5 flex-1 rounded-full bg-white/10">
            <motion.div
              animate={{ height: `${Math.min(100, (f.scrollY / 340) * 100)}%` }}
              transition={spring}
              className="absolute top-0 w-full rounded-full"
              style={{ background: "var(--accent)" }}
            />
          </div>
          <span className="mt-1 font-mono text-[9px] accent-text">{f.scrollY}px</span>
        </div>
      </div>
    </StageFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Stacking stage (3D)                                                 */
/* ------------------------------------------------------------------ */

function SlabMesh({ slab, onClick }: { slab: Slab; onClick: (s: Slab) => void }) {
  const group = useRef<Group>(null);
  const mat = useRef<MeshStandardMaterial>(null);

  useFrame(() => {
    if (group.current) {
      const p = group.current.position;
      p.z += (slab.z - p.z) * 0.08;
    }
    if (mat.current) {
      const targetE = slab.highlighted ? 0.85 : 0.22;
      mat.current.emissiveIntensity += (targetE - mat.current.emissiveIntensity) * 0.1;
      const targetO = slab.dimmed ? 0.18 : 0.92;
      mat.current.opacity += (targetO - mat.current.opacity) * 0.1;
    }
  });

  return (
    <group
      ref={group}
      position={[slab.x, slab.y, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onClick(slab);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
      }}
    >
      <RoundedBox args={[slab.w, slab.h, 0.06]} radius={0.03} smoothness={2}>
        <meshStandardMaterial
          ref={mat}
          color={slab.highlighted ? slab.color : "#141425"}
          emissive={slab.color}
          emissiveIntensity={0.22}
          transparent
          opacity={0.92}
          roughness={0.4}
          metalness={0.15}
        />
      </RoundedBox>
      <Text position={[0, slab.sub ? 0.09 : 0, 0.05]} fontSize={Math.min(0.2, slab.h * 0.3)} color={slab.highlighted ? "#0a0a12" : "#e8e8f2"} anchorX="center" anchorY="middle" fillOpacity={slab.dimmed ? 0.3 : 1}>
        {slab.label}
      </Text>
      {slab.sub && (
        <Text position={[0, -0.12, 0.05]} fontSize={Math.min(0.12, slab.h * 0.2)} color={slab.highlighted ? "#0a0a12" : "#8b8ba3"} anchorX="center" anchorY="middle" fillOpacity={slab.dimmed ? 0.3 : 1}>
          {slab.sub}
        </Text>
      )}
      {slab.paintOrder !== undefined && (
        <Text position={[-slab.w / 2 + 0.22, slab.h / 2 - 0.18, 0.06]} fontSize={0.22} color="#fbbf24" anchorX="center" anchorY="middle">
          {String(slab.paintOrder)}
        </Text>
      )}
    </group>
  );
}

function GroupBracket({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <group position={[2.05, -0.75, 0]}>
      <mesh>
        <boxGeometry args={[2.9, 2.1, 0.02]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.06} />
      </mesh>
      <Text position={[0, 1.25, 0.02]} fontSize={0.16} color="#ffffff" anchorX="center">
        one atomic paint unit
      </Text>
    </group>
  );
}

export function StackingStage({ index }: { index: number }) {
  const f = stackFrame(index);
  const [sel, setSel] = useState<Slab | null>(null);
  // Group bracket follows the card's z so it wraps card + badge.
  const card = f.slabs.find((s) => s.id === "card");

  return (
    <div className="relative h-full w-full">
      <Scene camera={[3.5, 2.2, 9]}>
        {f.slabs.map((s) => (
          <SlabMesh key={s.id} slab={s} onClick={setSel} />
        ))}
        <group position={[0, 0, card ? card.z - 0.06 : 0]}>
          <GroupBracket visible={!!f.grouped} />
        </group>
        {/* z axis hint */}
        <group position={[-3.9, -2.4, 0]}>
          <Text position={[0, 0, 1.6]} fontSize={0.16} color="#8b8ba3" anchorX="center" rotation={[0, 0.4, 0]}>
            paint order →
          </Text>
        </group>
      </Scene>

      <div className="pointer-events-none absolute left-3 top-3 z-10">
        <p className="glass px-3 py-1.5 font-mono text-[11px] accent-text">{f.note ?? "stacking contexts"}</p>
      </div>
      <p className="pointer-events-none absolute bottom-3 left-3 z-10 text-[10px] text-muted">
        drag to orbit · click a slab for details
      </p>

      <AnimatePresence>
        {sel && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="glass absolute right-3 top-3 z-20 w-56 p-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold" style={{ color: sel.color }}>
                {sel.label}
              </span>
              <button onClick={() => setSel(null)} className="pointer-events-auto text-muted hover:text-foreground">
                ✕
              </button>
            </div>
            <dl className="mt-2 space-y-1 font-mono text-[11px] text-muted">
              <div className="flex justify-between"><dt>slab height</dt><dd className="text-foreground">{sel.z.toFixed(2)}</dd></div>
              {sel.sub && <div className="flex justify-between"><dt>why</dt><dd className="text-foreground">{sel.sub}</dd></div>}
              {sel.id === "badge" && <p className="pt-1 normal-case">Trapped inside .card&apos;s stacking context — its 9999 only ranks it against siblings inside the card.</p>}
              {sel.id === "card" && <p className="pt-1 normal-case">transform created a stacking context: descendants are painted atomically with this slab.</p>}
            </dl>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
