"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type {
  DiffOp,
  MFrame,
  MNode,
  MScenario,
  PageItem,
  PipeState,
  VRow,
} from "./sim";

/* ------------------------------------------------------------------ */
/* DOM tree (recursive rows)                                           */
/* ------------------------------------------------------------------ */

const NODE_STYLES: Record<string, string> = {
  normal: "border-white/12 text-foreground",
  new: "text-black",
  dying: "border-red-400/70 text-red-300",
  updated: "text-black",
};

function TreeRow({
  node,
  depth,
  highlight,
  selected,
  onSelect,
}: {
  node: MNode;
  depth: number;
  highlight: string[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const state = node.state ?? "normal";
  const lit = highlight.includes(node.id);
  return (
    <>
      <motion.div
        layout
        key={node.id}
        initial={{ opacity: 0, x: -10 }}
        animate={{
          opacity: state === "dying" ? 0.55 : 1,
          x: 0,
          backgroundColor:
            state === "new" || state === "updated"
              ? "var(--accent)"
              : "rgba(255,255,255,0.03)",
        }}
        exit={{ opacity: 0, x: 24, transition: { duration: 0.35 } }}
        transition={{ type: "spring", stiffness: 250, damping: 26 }}
        style={{ marginLeft: depth * 14 }}
        className="mb-1"
      >
        <button
          onClick={() => onSelect(node.id)}
          className={`flex w-full items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-left font-mono text-[10px] leading-snug ${NODE_STYLES[state]} ${
            lit ? "glow" : ""
          } ${selected === node.id ? "ring-1 ring-white/40" : ""}`}
          style={lit ? { borderColor: "var(--accent)" } : undefined}
        >
          <span className="whitespace-nowrap">{node.label}</span>
          {node.text && (
            <span
              className={`truncate ${state === "new" || state === "updated" ? "text-black/70" : "text-muted"}`}
            >
              “{node.text}”
            </span>
          )}
          {node.attr && (
            <span className="rounded bg-amber-400/20 px-1 text-[9px] text-amber-300">
              {node.attr}
            </span>
          )}
          {node.observed && (
            <span title="observed by MutationObserver" className="text-[10px]">
              👁
            </span>
          )}
          {node.listener && (
            <motion.span
              layout
              animate={
                node.listenerDoomed
                  ? { scale: [1, 1.2, 1], opacity: [1, 0.5, 1] }
                  : {}
              }
              transition={{ repeat: node.listenerDoomed ? Infinity : 0, duration: 0.7 }}
              title={`event listener: ${node.listener}`}
              className={`ml-auto rounded border px-1 text-[9px] ${
                node.listenerDoomed
                  ? "border-red-400 text-red-300"
                  : state === "new" || state === "updated"
                    ? "border-black/30 text-black/80"
                    : "border-white/20 text-muted"
              }`}
            >
              🎧 {node.listener}
            </motion.span>
          )}
          {state === "dying" && <span className="ml-auto text-[9px]">☠</span>}
        </button>
      </motion.div>
      <AnimatePresence initial={false}>
        {node.children?.map((c) => (
          <TreeRow
            key={c.id}
            node={c}
            depth={depth + 1}
            highlight={highlight}
            selected={selected}
            onSelect={onSelect}
          />
        ))}
      </AnimatePresence>
    </>
  );
}

function TreePanel({
  frame,
  highlight,
}: {
  frame: MFrame;
  highlight: string[];
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const find = (node: MNode, id: string): MNode | null => {
    if (node.id === id) return node;
    for (const c of node.children ?? []) {
      const r = find(c, id);
      if (r) return r;
    }
    return null;
  };
  const sel = selected ? find(frame.tree, selected) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col rounded-xl border border-line bg-black/20 p-2">
      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
        DOM tree · click a node
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        <AnimatePresence initial={false}>
          <TreeRow
            node={frame.tree}
            depth={0}
            highlight={highlight}
            selected={selected}
            onSelect={(id) => setSelected((s) => (s === id ? null : id))}
          />
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {sel && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="glass absolute bottom-2 left-2 right-2 z-10 p-2 text-[10px]"
          >
            <div className="flex justify-between">
              <span className="font-mono font-semibold accent-text">{sel.label}</span>
              <button onClick={() => setSelected(null)} className="text-muted">
                ✕
              </button>
            </div>
            <div className="mt-1 space-y-0.5 font-mono text-muted">
              {sel.text && <div>textContent: “{sel.text}”</div>}
              <div>childNodes: {sel.children?.length ?? 0}</div>
              <div>listeners: {sel.listener ? `[${sel.listener}]` : "[]"}</div>
              {sel.observed && <div>observed: MutationObserver (subtree)</div>}
              {sel.attr && <div>attributes: {sel.attr}=&quot;&quot;</div>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Heap / detached zone                                                */
/* ------------------------------------------------------------------ */

function HeapZone({ frame }: { frame: MFrame }) {
  return (
    <div className="rounded-xl border border-dashed border-white/15 bg-black/20 p-2">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
        JS heap · detached nodes
      </div>
      <div className="mt-1 flex min-h-[26px] flex-wrap gap-1.5">
        {frame.heap.length === 0 && (
          <span className="text-[10px] text-muted/50">— empty —</span>
        )}
        <AnimatePresence>
          {frame.heap.map((h) => (
            <motion.div
              key={h.id}
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{
                opacity: h.state === "collected" ? 0.3 : 1,
                scale: h.state === "collected" ? 0.9 : 1,
              }}
              exit={{ opacity: 0, scale: 0.5 }}
              title={h.note}
              className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] ${
                h.state === "leak"
                  ? "border-red-400/70 text-red-300"
                  : h.state === "collected"
                    ? "border-white/10 text-muted line-through"
                    : "border-amber-300/50 text-amber-200"
              }`}
            >
              {h.state === "collected" ? "♻ " : "⬡ "}
              {h.label}
              {h.note && (
                <span className="ml-1 text-[9px] normal-case text-muted">
                  · {h.note}
                </span>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mini rendered page                                                  */
/* ------------------------------------------------------------------ */

function PagePreview({ page }: { page: PageItem[] }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-line bg-black/20 p-2">
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-red-400/60" />
        <span className="h-2 w-2 rounded-full bg-amber-300/60" />
        <span className="h-2 w-2 rounded-full bg-emerald-400/60" />
        <span className="ml-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
          Rendered page
        </span>
      </div>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto rounded-lg bg-white/[0.04] p-2.5">
        <AnimatePresence initial={false}>
          {page.map((item) => {
            if (item.kind === "title")
              return (
                <motion.div key={item.id} layout className="text-sm font-bold">
                  {item.label}
                </motion.div>
              );
            if (item.kind === "button")
              return (
                <motion.div
                  key={item.id}
                  layout
                  animate={{ opacity: item.state === "disabled" ? 0.4 : 1 }}
                  className="inline-block rounded-md px-2.5 py-1 text-[11px] font-semibold text-black"
                  style={{ background: "var(--accent)" }}
                >
                  {item.label}
                  {item.state === "disabled" && " (disabled)"}
                </motion.div>
              );
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{
                  opacity: 1,
                  height: "auto",
                  backgroundColor:
                    item.state === "new" || item.state === "flash"
                      ? ["rgba(255,255,255,0.06)", "rgba(45,212,191,0.35)", "rgba(255,255,255,0.06)"]
                      : "rgba(255,255,255,0.06)",
                }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.7 }}
                className="flex items-center gap-2 overflow-hidden rounded-md px-2 py-1 text-[11px]"
              >
                <span className="text-muted">☐</span>
                <span>{item.label}</span>
                {item.state === "broken" && (
                  <span
                    className="ml-auto rounded bg-red-400/20 px-1 text-[9px] text-red-300"
                    title="its click listener was destroyed by innerHTML"
                  >
                    click does nothing
                  </span>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* vDOM ghost trees + diff ops                                         */
/* ------------------------------------------------------------------ */

const OP_COLORS: Record<DiffOp["kind"], string> = {
  move: "#2dd4bf",
  update: "#fbbf24",
  insert: "#4ade80",
  remove: "#f87171",
  keep: "#8b8ba3",
};

function VRowChip({ row }: { row: VRow }) {
  const state = row.state ?? "normal";
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{
        opacity: 1,
        y: 0,
        borderColor:
          state === "moved"
            ? "var(--accent)"
            : state === "updated"
              ? "#fbbf24"
              : state === "new"
                ? "rgba(45,212,191,0.5)"
                : "rgba(255,255,255,0.12)",
      }}
      className="flex items-center gap-1.5 rounded-md border border-dashed px-1.5 py-0.5 font-mono text-[10px]"
    >
      <span>{row.label}</span>
      {row.vkey ? (
        <span className="ml-auto rounded bg-white/10 px-1 text-[9px] text-muted">
          key={row.vkey}
        </span>
      ) : (
        <span className="ml-auto rounded bg-red-400/15 px-1 text-[9px] text-red-300">
          no key
        </span>
      )}
      {state === "moved" && <span className="accent-text text-[9px]">⇅</span>}
      {state === "updated" && <span className="text-[9px] text-amber-300">✎</span>}
    </motion.div>
  );
}

function VdomPanel({ frame }: { frame: MFrame }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2">
        <div className="flex min-h-0 flex-col rounded-xl border border-dashed border-white/20 bg-black/20 p-2">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
            vDOM · current 👻
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            {frame.vdomOld?.map((r) => <VRowChip key={r.id} row={r} />) ?? (
              <span className="text-[10px] text-muted/50">—</span>
            )}
          </div>
        </div>
        <div className="flex min-h-0 flex-col rounded-xl border border-dashed border-white/20 bg-black/20 p-2">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
            vDOM · next render
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            <AnimatePresence>
              {frame.vdomNew ? (
                frame.vdomNew.map((r) => <VRowChip key={r.id} row={r} />)
              ) : (
                <span className="text-[10px] text-muted/50">
                  — not rendered yet —
                </span>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
      <div className="rounded-xl border border-line bg-black/20 p-2">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
          Diff → patch list
        </div>
        <div className="mt-1 min-h-[40px] space-y-0.5">
          {!frame.diffOps?.length && (
            <span className="text-[10px] text-muted/50">— no ops —</span>
          )}
          <AnimatePresence initial={false}>
            {frame.diffOps?.map((op, i) => (
              <motion.div
                key={op.op}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08 }}
                className="font-mono text-[10px]"
                style={{ color: OP_COLORS[op.kind] }}
              >
                {op.op}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* MutationObserver panel                                              */
/* ------------------------------------------------------------------ */

function LoopStrip({ loop }: { loop: NonNullable<MFrame["loop"]> }) {
  const lane = (
    label: string,
    state: "idle" | "running" | "done",
  ) => (
    <div className="flex items-center gap-2">
      <span className="w-16 text-[9px] uppercase tracking-wider text-muted">
        {label}
      </span>
      <motion.div
        animate={{
          backgroundColor:
            state === "running"
              ? "var(--accent)"
              : state === "done"
                ? "rgba(255,255,255,0.18)"
                : "rgba(255,255,255,0.05)",
        }}
        className={`h-2.5 flex-1 rounded-full ${state === "running" ? "pulse" : ""}`}
      />
      <span className="w-12 text-right font-mono text-[9px] text-muted">
        {state}
      </span>
    </div>
  );
  return (
    <div className="rounded-xl border border-line bg-black/20 p-2">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
        Event-loop timing
      </div>
      <div className="space-y-1">
        {lane("task", loop.task)}
        {lane("microtask", loop.microtask)}
      </div>
    </div>
  );
}

function ObserverPanel({ frame }: { frame: MFrame }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {frame.loop && <LoopStrip loop={frame.loop} />}
      <div
        className={`flex min-h-0 flex-1 flex-col rounded-xl border p-2 transition ${
          frame.recordsDelivered ? "glow border-transparent" : "border-line"
        } bg-black/20`}
        style={frame.recordsDelivered ? { borderColor: "var(--accent)" } : undefined}
      >
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            👁 MutationRecord queue
          </span>
          <span
            className={`rounded px-1.5 font-mono text-[9px] ${
              frame.recordsDelivered
                ? "bg-[var(--accent)] text-black"
                : "bg-white/10 text-muted"
            }`}
          >
            {frame.recordsDelivered ? "DELIVERED" : "queued"}
          </span>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {!frame.records?.length && (
            <span className="text-[10px] text-muted/50">— queue empty —</span>
          )}
          <AnimatePresence initial={false}>
            {frame.records?.map((r, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-md border border-white/12 px-1.5 py-1 font-mono text-[10px]"
              >
                <span className="accent-text">{r.type}</span>{" "}
                <span className="text-muted">on</span> {r.target}
                <div className="text-[9px] text-muted">{r.detail}</div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
      <PagePreview page={frame.page} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pipeline cost strip                                                 */
/* ------------------------------------------------------------------ */

const STAGES: Array<{ key: keyof Pick<MFrame["pipeline"], "style" | "layout" | "paint" | "composite">; label: string; color: string }> = [
  { key: "style", label: "Style", color: "#a78bfa" },
  { key: "layout", label: "Layout", color: "#34d399" },
  { key: "paint", label: "Paint", color: "#fb923c" },
  { key: "composite", label: "Composite", color: "#60a5fa" },
];

function PipelineStrip({ frame }: { frame: MFrame }) {
  return (
    <div className="glass flex items-center gap-2 px-3 py-2">
      <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
        Pipeline
      </span>
      {STAGES.map((s, i) => {
        const state: PipeState = frame.pipeline[s.key];
        return (
          <div key={s.key} className="flex items-center gap-2">
            {i > 0 && <span className="text-muted/40">→</span>}
            <motion.div
              animate={{
                backgroundColor:
                  state === "run" ? s.color : "rgba(255,255,255,0.06)",
                boxShadow:
                  state === "run" ? `0 0 14px -2px ${s.color}` : "none",
              }}
              className={`flex items-center gap-1 rounded-md px-2 py-0.5 ${state === "run" ? "pulse" : ""}`}
            >
              <span
                className={`font-mono text-[10px] font-semibold ${
                  state === "run"
                    ? "text-black"
                    : state === "skip"
                      ? "text-muted line-through"
                      : "text-muted"
                }`}
              >
                {s.label}
              </span>
            </motion.div>
          </div>
        );
      })}
      {frame.pipeline.note && (
        <motion.span
          key={frame.pipeline.note}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="ml-2 truncate text-[10px] italic text-muted"
        >
          {frame.pipeline.note}
        </motion.span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Callout + cost panel                                                */
/* ------------------------------------------------------------------ */

function Callout({ text }: { text?: string }) {
  return (
    <AnimatePresence mode="wait">
      {text && (
        <motion.div
          key={text}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="glass pointer-events-none absolute left-1/2 top-2 z-20 -translate-x-1/2 whitespace-nowrap px-3 py-1.5 font-mono text-[11px] accent-text"
        >
          {text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CostOverlay({ cost }: { cost?: MFrame["cost"] }) {
  return (
    <AnimatePresence>
      {cost && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="glass glow absolute bottom-14 left-1/2 z-20 w-[min(440px,90%)] -translate-x-1/2 p-3"
          style={{ borderColor: "var(--accent)" }}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider accent-text">
            {cost.title}
          </div>
          <div className="mt-1.5 space-y-1">
            {cost.rows.map((r) => (
              <div key={r.label} className="flex justify-between gap-3 text-[11px]">
                <span className="text-muted">{r.label}</span>
                <span
                  className={`text-right font-mono ${r.bad ? "text-red-300" : "accent-text"}`}
                >
                  {r.value}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Stage                                                               */
/* ------------------------------------------------------------------ */

export function Stage({
  scenario,
  frame,
  highlight,
}: {
  scenario: MScenario;
  frame: MFrame;
  highlight: string[];
}) {
  return (
    <div className="relative flex h-full w-full flex-col gap-2 p-3">
      <Callout text={frame.callout} />
      <div className="flex min-h-0 flex-1 gap-2">
        <div className="flex min-h-0 w-[46%] flex-col gap-2">
          <TreePanel frame={frame} highlight={highlight} />
          {(scenario.id === "remove" ||
            scenario.id === "append" ||
            scenario.id === "innerhtml") && <HeapZone frame={frame} />}
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          {scenario.panel === "page" && <PagePreview page={frame.page} />}
          {scenario.panel === "vdom" && <VdomPanel frame={frame} />}
          {scenario.panel === "observer" && <ObserverPanel frame={frame} />}
        </div>
      </div>
      <PipelineStrip frame={frame} />
      <CostOverlay cost={frame.cost} />
    </div>
  );
}
