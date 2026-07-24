"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { EPFrame, EPScenario, ListenerDef, TreeNodeDef } from "./sim";

const ROW_H = 15.5; // % of stage height per tree level (6 levels)

function nodeY(depth: number) {
  return 4 + depth * ROW_H;
}

/* ------------------------------------------------------------------ */
/* Listener badge                                                      */
/* ------------------------------------------------------------------ */

function ListenerBadge({
  listener,
  frame,
  offPath,
}: {
  listener: ListenerDef;
  frame: EPFrame;
  offPath: boolean;
}) {
  const firing = frame.firing === listener.id;
  const fired = frame.fired.includes(listener.id);
  const skipReason = frame.skipped[listener.id];
  const arrow = listener.phase === "capture" ? "▼" : "▲";

  let cls = "border-white/15 text-muted";
  if (firing) cls = "border-transparent text-black";
  else if (fired) cls = "text-foreground";
  else if (skipReason || offPath) cls = "border-white/10 text-muted/50 line-through";

  return (
    <motion.span
      layout
      title={
        skipReason ??
        (offPath
          ? "not on the propagation path — never receives this event"
          : `${listener.phase} phase${listener.note ? " — " + listener.note : ""}`)
      }
      animate={
        firing
          ? { scale: [1, 1.25, 1.05], backgroundColor: "var(--accent)" }
          : { scale: 1, backgroundColor: "rgba(255,255,255,0.03)" }
      }
      transition={{ duration: 0.45 }}
      className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded border px-1 py-px font-mono text-[9px] leading-tight ${cls}`}
      style={fired && !firing ? { borderColor: "var(--accent)" } : undefined}
    >
      <span aria-hidden>{arrow}</span>
      {listener.name}
      {skipReason && <span aria-hidden> ✕</span>}
    </motion.span>
  );
}

/* ------------------------------------------------------------------ */
/* Tree node                                                           */
/* ------------------------------------------------------------------ */

function TreeNodeView({
  node,
  scenario,
  frame,
  highlighted,
  selected,
  onSelect,
}: {
  node: TreeNodeDef;
  scenario: EPScenario;
  frame: EPFrame;
  highlighted: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const onPath = scenario.path.includes(node.id);
  const listeners = scenario.listeners.filter((l) => l.node === node.id);
  const orbHere = frame.orb?.node === node.id;
  const dimmed = frame.pathHighlight && !onPath;

  return (
    <div
      className="absolute -translate-x-1/2"
      style={{ left: `${node.x}%`, top: `${nodeY(node.depth)}%`, zIndex: 2 }}
    >
      <motion.button
        onClick={onSelect}
        animate={{ opacity: dimmed ? 0.35 : 1 }}
        className={`glass block px-2 py-1 text-left transition ${
          selected ? "ring-1 ring-white/40" : ""
        } ${orbHere || highlighted ? "glow" : ""}`}
        style={{
          borderColor:
            orbHere || highlighted ? "var(--accent)" : undefined,
        }}
      >
        <span
          className={`block whitespace-nowrap font-mono text-[11px] leading-tight ${
            orbHere ? "accent-text" : ""
          }`}
        >
          {node.label}
        </span>
        {node.sub && (
          <span className="block whitespace-nowrap text-[9px] leading-tight text-muted">
            {node.sub}
          </span>
        )}
      </motion.button>
      {listeners.length > 0 && (
        <div className="mt-0.5 flex max-w-[150px] flex-wrap justify-center gap-0.5">
          {listeners.map((l) => (
            <ListenerBadge
              key={l.id}
              listener={l}
              frame={frame}
              offPath={scenario.offPath.includes(l.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The glowing orb                                                     */
/* ------------------------------------------------------------------ */

function Orb({ frame, scenario }: { frame: EPFrame; scenario: EPScenario }) {
  const node = frame.orb
    ? scenario.nodes.find((n) => n.id === frame.orb!.node)
    : null;

  return (
    <AnimatePresence>
      {node && !frame.orbDead && frame.orb!.phase !== "none" && (
        <motion.div
          key="orb"
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{
            left: `${node.x}%`,
            top: `${nodeY(node.depth)}%`,
            opacity: 1,
            scale: 1,
          }}
          exit={{ opacity: 0, scale: 2.4 }}
          transition={{ type: "spring", stiffness: 170, damping: 22 }}
          className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            zIndex: 5,
            marginLeft: node.x >= 50 ? "4.6rem" : "-4.6rem",
            background:
              "radial-gradient(circle, #fff 0%, var(--accent) 45%, transparent 75%)",
            boxShadow: "0 0 18px 4px var(--accent)",
          }}
        />
      )}
      {node && frame.orbDead && (
        <motion.div
          key="orb-dead"
          initial={{ opacity: 1, scale: 1 }}
          animate={{ opacity: [1, 0.7, 0.4], scale: [1, 1.6, 0.2] }}
          transition={{ duration: 0.9 }}
          className="pointer-events-none absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold"
          style={{
            zIndex: 5,
            left: `${node.x}%`,
            top: `${nodeY(node.depth)}%`,
            marginLeft: node.x >= 50 ? "4.6rem" : "-4.6rem",
            color: "var(--accent)",
            textShadow: "0 0 10px var(--accent)",
          }}
        >
          ✕
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Edges                                                               */
/* ------------------------------------------------------------------ */

function Edges({ scenario, frame }: { scenario: EPScenario; frame: EPFrame }) {
  const edges = useMemo(
    () =>
      scenario.nodes
        .filter((n) => n.parent)
        .map((n) => ({
          id: n.id,
          from: scenario.nodes.find((p) => p.id === n.parent)!,
          to: n,
        })),
    [scenario],
  );
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ zIndex: 1 }}
      aria-hidden
    >
      {edges.map((e) => {
        const onPath =
          scenario.path.includes(e.from.id) && scenario.path.includes(e.to.id);
        const lit = frame.pathHighlight && onPath;
        return (
          <line
            key={e.id}
            x1={e.from.x}
            y1={nodeY(e.from.depth) + 2}
            x2={e.to.x}
            y2={nodeY(e.to.depth) - 1}
            stroke={lit ? "var(--accent)" : "rgba(255,255,255,0.16)"}
            strokeWidth={lit ? 2 : 1}
            strokeDasharray={onPath ? undefined : "3 3"}
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Console log lane                                                    */
/* ------------------------------------------------------------------ */

const LOG_COLORS: Record<string, string> = {
  capture: "#38bdf8",
  target: "#facc15",
  bubble: "#4ade80",
  stop: "#f87171",
  default: "#e879f9",
  info: "#8b8ba3",
};

function LogLane({ frame }: { frame: EPFrame }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [frame.logs.length]);

  return (
    <div className="glass flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
        Console — listener log
      </div>
      <div ref={ref} className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
        {frame.logs.length === 0 && (
          <p className="text-[10px] text-muted/60">— no listeners fired yet —</p>
        )}
        <AnimatePresence initial={false}>
          {frame.logs.map((log) => (
            <motion.div
              key={log.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="whitespace-nowrap font-mono text-[10px] leading-relaxed"
              style={{ color: LOG_COLORS[log.kind] }}
            >
              {log.kind === "stop" ? "🛑 " : log.kind === "default" ? "🚫 " : "⚡ "}
              {log.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Status + default-action panels                                      */
/* ------------------------------------------------------------------ */

function StatusPanel({ frame }: { frame: EPFrame }) {
  const chips: Array<{ label: string; on: boolean; color: string }> = [
    { label: "propagationStopped", on: frame.stopped, color: "#f87171" },
    { label: "defaultPrevented", on: frame.defaultPrevented, color: "#e879f9" },
  ];
  return (
    <div className="glass p-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
          Phase
        </span>
        <motion.span
          key={frame.phaseLabel}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-mono text-[11px] font-bold accent-text"
        >
          {frame.phaseLabel}
        </motion.span>
      </div>
      <div className="mt-2 space-y-1">
        {chips.map((c) => (
          <div key={c.label} className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-muted">{c.label}</span>
            <span
              className="rounded px-1.5 font-mono text-[10px] font-bold"
              style={{
                color: c.on ? "#0a0a12" : "var(--muted)",
                background: c.on ? c.color : "rgba(255,255,255,0.05)",
              }}
            >
              {String(c.on)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DefaultActionPanel({ frame }: { frame: EPFrame }) {
  const state = frame.defaultAction;
  return (
    <div className="glass p-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
        Default action
      </div>
      <div className="mt-2 flex items-center gap-2">
        <motion.span
          animate={{
            borderColor:
              state === "prevented"
                ? "#f87171"
                : state === "performed"
                  ? "var(--accent)"
                  : "rgba(255,255,255,0.25)",
          }}
          className="relative flex h-5 w-5 items-center justify-center rounded border-2"
        >
          {state === "performed" && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="accent-text text-sm font-bold"
            >
              ✓
            </motion.span>
          )}
          {state === "prevented" && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="text-sm font-bold text-red-400"
            >
              ✕
            </motion.span>
          )}
        </motion.span>
        <div className="text-[10px] leading-tight">
          <div className="font-mono">checkbox toggle</div>
          <div
            className={
              state === "prevented"
                ? "font-semibold text-red-400 line-through"
                : "text-muted"
            }
          >
            {state === "pending"
              ? "pending — runs after dispatch"
              : state === "performed"
                ? "performed by the browser"
                : "canceled by preventDefault()"}
          </div>
        </div>
      </div>
    </div>
  );
}

function MatchPanel({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="glass p-2.5"
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            Delegate matching
          </div>
          <pre className="mt-1.5 whitespace-pre-wrap font-mono text-[10px] leading-relaxed">
            <span className="text-muted">e.currentTarget</span> = {"<ul#todos>"}
            {"\n"}
            <span className="text-muted">e.target</span> ={" "}
            <span className="accent-text">{"<li> Ship the demo"}</span>
            {"\n"}
            <span className="text-muted">e.target.closest(&quot;li&quot;)</span>{" "}
            → <span className="accent-text">match ✓</span>
          </pre>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Node detail popover                                                 */
/* ------------------------------------------------------------------ */

function NodeDetail({
  nodeId,
  scenario,
  frame,
  onClose,
}: {
  nodeId: string;
  scenario: EPScenario;
  frame: EPFrame;
  onClose: () => void;
}) {
  const node = scenario.nodes.find((n) => n.id === nodeId);
  if (!node) return null;
  const listeners = scenario.listeners.filter((l) => l.node === nodeId);
  const onPath = scenario.path.includes(nodeId);
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass absolute left-2 top-2 z-10 w-56 p-3 text-xs"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold accent-text">
          {node.label}
        </span>
        <button
          onClick={onClose}
          className="text-muted hover:text-foreground"
          aria-label="close"
        >
          ✕
        </button>
      </div>
      <p className="mt-1 text-[10px] text-muted">
        {onPath
          ? `On the propagation path (position ${scenario.path.indexOf(nodeId) + 1} of ${scenario.path.length}).`
          : "NOT on this event's path — no listener here can hear the click."}
      </p>
      <div className="mt-2 space-y-1">
        {listeners.length === 0 && (
          <p className="text-[10px] text-muted/70">No listeners registered.</p>
        )}
        {listeners.map((l) => {
          const skipped = frame.skipped[l.id];
          const fired = frame.fired.includes(l.id);
          return (
            <div key={l.id} className="font-mono text-[10px]">
              <span className={skipped ? "text-muted/50 line-through" : ""}>
                {l.phase === "capture" ? "▼" : "▲"} {l.name} ({l.phase})
              </span>{" "}
              {fired && <span className="accent-text">fired</span>}
              {skipped && <span className="text-red-400"> skipped</span>}
              {skipped && (
                <div className="text-[9px] text-red-400/80">↳ {skipped}</div>
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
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
  scenario: EPScenario;
  frame: EPFrame;
  highlight: string[];
}) {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="flex h-full w-full gap-3 p-3">
      {/* Tree */}
      <div className="relative min-w-0 flex-1 overflow-hidden rounded-xl border border-line bg-black/20">
        <div className="absolute left-2 top-1.5 z-[3] text-[10px] font-semibold uppercase tracking-wider text-muted">
          DOM tree · click any node
        </div>
        {/* phase direction hint */}
        <div className="absolute right-2 top-1.5 z-[3] font-mono text-[10px] text-muted">
          {frame.orb?.phase === "capture" && "▼ diving (capture)"}
          {frame.orb?.phase === "target" && "◉ at target"}
          {frame.orb?.phase === "bubble" && "▲ rising (bubble)"}
        </div>
        <Edges scenario={scenario} frame={frame} />
        {scenario.nodes.map((n) => (
          <TreeNodeView
            key={n.id}
            node={n}
            scenario={scenario}
            frame={frame}
            highlighted={highlight.includes(n.id)}
            selected={selected === n.id}
            onSelect={() => setSelected((s) => (s === n.id ? null : n.id))}
          />
        ))}
        <Orb frame={frame} scenario={scenario} />
        <AnimatePresence>
          {selected && (
            <NodeDetail
              nodeId={selected}
              scenario={scenario}
              frame={frame}
              onClose={() => setSelected(null)}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Right rail */}
      <div className="flex w-52 shrink-0 flex-col gap-2 sm:w-60">
        <StatusPanel frame={frame} />
        {scenario.defaultWidget === "checkbox" && (
          <DefaultActionPanel frame={frame} />
        )}
        <MatchPanel visible={frame.showMatch} />
        <LogLane frame={frame} />
      </div>
    </div>
  );
}
