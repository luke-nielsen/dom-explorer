"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  COMMANDS,
  EL,
  LAYERS,
  PAGE_H,
  PAGE_W,
  TILE_COUNT,
  commandsVisible,
  layersVisible,
  phaseFor,
  rasterThreads,
  tileRegion,
  tileState,
  type Phase,
  type Region,
  type TileState,
} from "./sim";

const spring = { type: "spring", stiffness: 160, damping: 22 } as const;

/* ------------------------------------------------------------------ */
/* The mock page                                                       */
/* ------------------------------------------------------------------ */

function PageMock({ index, highlight }: { index: number; highlight?: string[] }) {
  const phase = phaseFor(index);
  const nCmd = commandsVisible(index);
  const prevCmd = commandsVisible(index - 1);
  const fresh: Region[] = phase === "record" ? COMMANDS.slice(prevCmd, nCmd).map((c) => c.target) : [];
  const painted = (cmdIdx: number) => phase !== "record" || nCmd > cmdIdx;
  const promoted = (id: string, from: number) => phase === "layers" && index >= from;
  const glowIf = (id: string) =>
    highlight?.includes(id) ? { boxShadow: "0 0 16px -2px var(--accent)", outline: "1.5px solid var(--accent)" } : undefined;

  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-lg"
      style={{ width: PAGE_W, height: PAGE_H, border: "1.5px solid rgba(255,255,255,0.25)", background: "#0a0a12" }}
    >
      {/* body background */}
      <motion.div
        className="absolute inset-0"
        animate={{ opacity: painted(1) ? 1 : 0.12 }}
        style={{ background: "#0f1420" }}
      />
      {/* header */}
      <motion.div
        className="absolute"
        animate={{ opacity: painted(2) ? 1 : 0.12 }}
        style={{ ...rectStyle(EL.header), background: "#1e293b", ...glowIf("header"), ...(promoted("header", 4) ? promotedStyle("#34d399") : {}) }}
      >
        <motion.span
          animate={{ opacity: painted(3) ? 1 : 0.15 }}
          className="absolute left-3.5 top-3 text-sm font-semibold text-white"
        >
          Nebula
        </motion.span>
        {promoted("header", 4) && <LayerChip color="#34d399" label="layer" />}
      </motion.div>
      {/* hero */}
      <motion.div
        className="absolute flex items-center justify-center rounded"
        animate={{ opacity: painted(4) ? 1 : 0.12 }}
        style={{
          ...rectStyle(EL.hero),
          background: "linear-gradient(135deg, #1d4ed8 0%, #7c3aed 60%, #0ea5e9 100%)",
          ...glowIf("hero"),
          ...(promoted("hero", 3) ? promotedStyle("#38bdf8") : {}),
        }}
      >
        <span className="text-2xl">🏔</span>
        {promoted("hero", 3) && <LayerChip color="#38bdf8" label="layer · will-change" />}
      </motion.div>
      {/* paragraph lines */}
      <motion.div className="absolute rounded-sm" animate={{ opacity: painted(5) ? 1 : 0.12 }} style={{ ...rectStyle(EL.para1), background: "#334155" }} />
      <motion.div className="absolute rounded-sm" animate={{ opacity: painted(6) ? 1 : 0.12 }} style={{ ...rectStyle(EL.para2), background: "#334155" }} />
      {/* video */}
      <motion.div
        className="absolute flex items-center justify-center rounded"
        animate={{ opacity: phase === "record" ? 0.12 : 1 }}
        style={{ ...rectStyle(EL.video), background: "#111827", border: "1px solid #1f2937", ...glowIf("video"), ...(promoted("video", 3) ? promotedStyle("#a78bfa") : {}) }}
      >
        <span className="text-xl text-white/70">▶</span>
        {promoted("video", 3) && <LayerChip color="#a78bfa" label="layer · video" />}
      </motion.div>
      {/* button */}
      <motion.div
        className="absolute flex items-center justify-center rounded-lg text-[11px] font-semibold text-black"
        animate={{ opacity: painted(7) ? 1 : 0.12 }}
        style={{
          ...rectStyle(EL.button),
          background: "#fb923c",
          border: painted(8) ? "1.5px solid #fdba74" : "1.5px solid transparent",
        }}
      >
        <motion.span animate={{ opacity: painted(9) ? 1 : 0.15 }}>Get started</motion.span>
      </motion.div>

      {/* freshly-recorded command flashes */}
      <AnimatePresence>
        {fresh.map((r, k) => (
          <motion.div
            key={`${index}-${k}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.9, 0.35] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, times: [0, 0.3, 1] }}
            className="pointer-events-none absolute rounded"
            style={{ ...rectStyle(r), border: "2px solid var(--accent)", background: "rgba(251,146,60,0.12)" }}
          />
        ))}
      </AnimatePresence>

      {/* tile grid overlay */}
      {index >= 13 && (
        <div className="pointer-events-none absolute inset-0">
          {Array.from({ length: TILE_COUNT }, (_, t) => (
            <Tile key={t} t={t} state={tileState(t, index)} index={index} />
          ))}
          {/* viewport marker during prioritization */}
          {index === 14 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute left-0 top-0 w-full"
              style={{ height: PAGE_H / 2, border: "2px dashed var(--accent)" }}
            >
              <span className="absolute right-1 top-1 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] accent-text">
                viewport → raster first
              </span>
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}

function rectStyle(r: Region): React.CSSProperties {
  return { left: r.x, top: r.y, width: r.w, height: r.h };
}

function promotedStyle(color: string): React.CSSProperties {
  return { outline: `1.5px solid ${color}`, boxShadow: `0 0 14px -2px ${color}` };
}

function LayerChip({ color, label }: { color: string; label: string }) {
  return (
    <motion.span
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="absolute -top-1 right-1 -translate-y-full whitespace-nowrap rounded bg-black/80 px-1.5 py-0.5 font-mono text-[8px]"
      style={{ color, zIndex: 5 }}
    >
      ▤ {label}
    </motion.span>
  );
}

function Tile({ t, state, index }: { t: number; state: TileState; index: number }) {
  const r = tileRegion(t);
  if (state === "none") return null;
  return (
    <div className="absolute" style={rectStyle(r)}>
      {(state === "pending" || state === "queued") && (
        <div className="absolute inset-0" style={{ background: "rgba(5,5,10,0.72)", border: "1px dashed rgba(255,255,255,0.25)" }}>
          {state === "queued" && (
            <span className="absolute left-1 top-1 font-mono text-[9px] text-muted">#{t}</span>
          )}
        </div>
      )}
      {state === "rastering" && (
        <div className="absolute inset-0 overflow-hidden" style={{ border: "1px solid var(--accent)" }}>
          {/* dark cover that peels away downward, revealing rastered pixels */}
          <motion.div
            key={`peel-${index}-${t}`}
            initial={{ height: "100%" }}
            animate={{ height: "0%" }}
            transition={{ duration: 1.8, ease: "linear", delay: (t % 4) * 0.18 }}
            className="absolute bottom-0 left-0 w-full"
            style={{ background: "rgba(5,5,10,0.72)" }}
          />
          <motion.div
            key={`line-${index}-${t}`}
            initial={{ top: "0%" }}
            animate={{ top: "100%" }}
            transition={{ duration: 1.8, ease: "linear", delay: (t % 4) * 0.18 }}
            className="absolute left-0 h-[2px] w-full"
            style={{ background: "var(--accent)", boxShadow: "0 0 8px var(--accent)" }}
          />
        </div>
      )}
      {state === "ready" && (
        <motion.div
          initial={{ opacity: 0.9 }}
          animate={{ opacity: 0.35 }}
          transition={{ duration: 1.2 }}
          className="absolute inset-0"
          style={{ border: "1px solid rgba(52,211,153,0.8)" }}
        />
      )}
      {state === "uploaded" && (
        <div className="absolute inset-0" style={{ border: "1px solid rgba(96,165,250,0.5)" }}>
          <span className="absolute bottom-0.5 right-1 font-mono text-[8px] text-sky-300">GPU ✓</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Right-hand phase panels                                             */
/* ------------------------------------------------------------------ */

function LayersPanel({ index, highlight }: { index: number; highlight?: string[] }) {
  const n = layersVisible(index);
  return (
    <div className="w-64">
      <PanelTitle>Paint layers</PanelTitle>
      <div className="relative mt-2 space-y-2">
        <AnimatePresence>
          {LAYERS.slice(0, n).map((l, k) => (
            <motion.div
              key={l.id}
              initial={{ opacity: 0, x: 24, rotate: 2 }}
              animate={{ opacity: 1, x: k * 6, rotate: 0 }}
              exit={{ opacity: 0 }}
              transition={spring}
              className={`glass p-2.5 ${highlight?.includes(l.id) ? "pulse" : ""}`}
              style={{ borderLeft: `3px solid ${l.color}`, boxShadow: highlight?.includes(l.id) ? `0 0 16px -4px ${l.color}` : undefined }}
            >
              <p className="text-xs font-semibold" style={{ color: l.color }}>
                {l.name}
              </p>
              <p className="mt-0.5 text-[10px] leading-snug text-muted">{l.reason}</p>
            </motion.div>
          ))}
        </AnimatePresence>
        {n === 0 && <p className="text-xs text-muted">No layers yet — deciding…</p>}
      </div>
      {n === 4 && (
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 font-mono text-[10px] text-muted">
          memory ≈ Σ (w × h × 4 bytes) per layer
        </motion.p>
      )}
    </div>
  );
}

function DisplayListPanel({ index }: { index: number }) {
  const n = commandsVisible(index);
  const prev = commandsVisible(index - 1);
  return (
    <div className="w-72">
      <PanelTitle>
        Display list <span className="font-mono text-[10px] text-muted">({n} commands)</span>
      </PanelTitle>
      <div className="mt-2 max-h-[300px] space-y-1 overflow-y-auto pr-1">
        <AnimatePresence>
          {COMMANDS.slice(0, n).map((c, k) => (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={spring}
              className={`rounded-md border px-2 py-1 font-mono text-[10px] leading-snug ${
                k >= prev ? "border-[var(--accent)] text-foreground" : "border-line text-muted"
              }`}
              style={k >= prev ? { background: "rgba(251,146,60,0.1)" } : undefined}
            >
              <span className="mr-1.5 text-muted">{String(k).padStart(2, "0")}</span>
              {c.text}
              {c.note && k >= prev && <span className="ml-1 accent-text">← {c.note}</span>}
            </motion.div>
          ))}
        </AnimatePresence>
        {n === 0 && <p className="text-xs text-muted">Empty. Recording starts on the next step…</p>}
      </div>
    </div>
  );
}

function RasterPanel({ index }: { index: number }) {
  const threads = rasterThreads(index);
  return (
    <div className="w-64">
      <PanelTitle>Raster threads</PanelTitle>
      <div className="mt-2 space-y-2">
        {threads.map((tile, k) => (
          <div key={k} className="glass flex items-center gap-2 px-2.5 py-2">
            <span className="font-mono text-[10px] text-muted">raster-{k}</span>
            {tile !== null ? (
              <motion.span
                key={`${index}-${tile}`}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded px-1.5 py-0.5 font-mono text-[10px] text-black"
                style={{ background: "var(--accent)" }}
              >
                tile-{tile} ⚙ replaying commands
              </motion.span>
            ) : (
              <span className="font-mono text-[10px] text-muted">idle</span>
            )}
          </div>
        ))}
      </div>
      <div className="mt-3 space-y-1 font-mono text-[10px] text-muted">
        <p><span className="text-foreground">▨ dark</span> pending · <span className="accent-text">▤ scanning</span> rastering</p>
        <p><span className="text-emerald-300">□ green</span> ready · <span className="text-sky-300">□ blue</span> on GPU</p>
      </div>
    </div>
  );
}

function GpuShelf({ index }: { index: number }) {
  const uploaded: number[] = [];
  for (let t = 0; t < TILE_COUNT; t++) if (tileState(t, index) === "uploaded") uploaded.push(t);
  return (
    <div className="w-64">
      <PanelTitle>
        GPU memory <span className="font-mono text-[10px] text-muted">({uploaded.length}/{TILE_COUNT} textures)</span>
      </PanelTitle>
      <div
        className="mt-2 grid grid-cols-4 gap-1.5 rounded-lg p-2"
        style={{ border: "1.5px solid rgba(96,165,250,0.5)", background: "rgba(96,165,250,0.05)" }}
      >
        {Array.from({ length: TILE_COUNT }, (_, t) => {
          const up = uploaded.includes(t);
          return (
            <div key={t} className="relative aspect-square rounded" style={{ border: "1px dashed rgba(255,255,255,0.15)" }}>
              <AnimatePresence>
                {up && (
                  <motion.div
                    key="tex"
                    initial={{ opacity: 0, x: -120, y: -20, scale: 0.6 }}
                    animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                    transition={{ ...spring, delay: (t % 6) * 0.08 }}
                    className="absolute inset-0 flex items-center justify-center rounded font-mono text-[9px] text-sky-200"
                    style={{ background: "linear-gradient(135deg, rgba(56,189,248,0.35), rgba(124,58,237,0.35))", border: "1px solid rgba(96,165,250,0.6)" }}
                  >
                    t{t}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
      <p className="mt-2 font-mono text-[10px] text-muted">texture = sampled by the compositor next frame</p>
    </div>
  );
}

function PanelTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-xs font-semibold uppercase tracking-widest text-muted">{children}</h3>;
}

/* ------------------------------------------------------------------ */
/* The full stage                                                      */
/* ------------------------------------------------------------------ */

const PHASE_LABEL: Record<Phase, string> = {
  layers: "1 · layerize",
  record: "2 · record display list",
  raster: "3 · rasterize tiles",
  upload: "4 · upload textures",
  done: "✓ ready to composite",
};

export function PaintStage({ index, highlight }: { index: number; highlight?: string[] }) {
  const phase = phaseFor(index);
  return (
    <div className="museum-bg flex h-full w-full items-center justify-center overflow-auto p-6">
      <div>
        {/* phase breadcrumb */}
        <div className="mb-4 flex flex-wrap justify-center gap-1.5">
          {(Object.keys(PHASE_LABEL) as Phase[]).map((p) => (
            <span
              key={p}
              className={`rounded-full border px-2.5 py-1 font-mono text-[10px] transition ${
                p === phase ? "border-transparent font-semibold text-black" : "border-line text-muted"
              }`}
              style={p === phase ? { background: "var(--accent)" } : undefined}
            >
              {PHASE_LABEL[p]}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-start justify-center gap-6">
          <PageMock index={index} highlight={highlight} />
          <AnimatePresence mode="wait">
            <motion.div
              key={phase === "done" ? "upload" : phase}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.25 }}
            >
              {phase === "layers" && <LayersPanel index={index} highlight={highlight} />}
              {phase === "record" && <DisplayListPanel index={index} />}
              {phase === "raster" && <RasterPanel index={index} />}
              {(phase === "upload" || phase === "done") && <GpuShelf index={index} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
