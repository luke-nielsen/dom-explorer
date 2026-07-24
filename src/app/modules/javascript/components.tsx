"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { CodeBlock } from "@/components/CodeBlock";
import type { Binding, HeapObj, JsScenario, JsStep } from "./data";

/* ------------------------------------------------------------------ */
/* Reference arrows — measured every animation frame so they track     */
/* framer-motion layout transitions, and derived purely from state.    */
/* ------------------------------------------------------------------ */

interface ArrowSpec {
  from: string; // data-anchor id
  to: string;
  active?: boolean;
}

interface ArrowPath {
  key: string;
  d: string;
  active: boolean;
}

function ArrowLayer({
  hostRef,
  arrows,
  accent,
}: {
  hostRef: RefObject<HTMLDivElement | null>;
  arrows: ArrowSpec[];
  accent: string;
}) {
  const [paths, setPaths] = useState<ArrowPath[]>([]);

  useEffect(() => {
    let raf = 0;
    let prevSig = "";
    const tick = () => {
      const host = hostRef.current;
      if (host) {
        const hb = host.getBoundingClientRect();
        // The SVG scrolls with the content, so express coordinates in
        // content space by adding the host's scroll offsets.
        const ox = host.scrollLeft - hb.left;
        const oy = host.scrollTop - hb.top;
        const next: ArrowPath[] = [];
        for (const a of arrows) {
          const fe = host.querySelector(`[data-anchor="${a.from}"]`);
          const te = host.querySelector(`[data-anchor="${a.to}"]`);
          if (!fe || !te) continue;
          const fb = fe.getBoundingClientRect();
          const tb = te.getBoundingClientRect();
          if (fb.width === 0 || tb.width === 0) continue;
          // Leave from the closest horizontal edge of the source, enter the
          // closest edge of the target.
          const fromLeft = fb.left + fb.width / 2 <= tb.left + tb.width / 2;
          const x1 = (fromLeft ? fb.right : fb.left) + ox;
          const y1 = fb.top + fb.height / 2 + oy;
          const x2 = (fromLeft ? tb.left - 4 : tb.right + 4) + ox;
          const y2 = tb.top + tb.height / 2 + oy;
          const dx = Math.max(28, Math.abs(x2 - x1) * 0.45) * (fromLeft ? 1 : -1);
          const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
          next.push({ key: `${a.from}→${a.to}`, d, active: !!a.active });
        }
        const sig = next.map((p) => p.key + p.d + p.active).join("|");
        if (sig !== prevSig) {
          prevSig = sig;
          setPaths(next);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [arrows, hostRef]);

  return (
    <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible">
      <defs>
        <marker id="js-arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 0.5 L 8 4 L 0 7.5 z" fill="rgba(255,255,255,0.45)" />
        </marker>
        <marker id="js-arr-hot" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 0.5 L 8 4 L 0 7.5 z" fill={accent} />
        </marker>
      </defs>
      {paths.map((p) => (
        <path
          key={p.key}
          d={p.d}
          fill="none"
          stroke={p.active ? accent : "rgba(255,255,255,0.30)"}
          strokeWidth={p.active ? 2 : 1.25}
          markerEnd={p.active ? "url(#js-arr-hot)" : "url(#js-arr)"}
          className={p.active ? "pulse" : undefined}
        />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function LaneTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
      {children}
    </div>
  );
}

function BindingRow({ b, anchor }: { b: Binding; anchor: string }) {
  return (
    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
      <span className="text-sky-300">{b.name}</span>
      {b.ref ? (
        <span
          data-anchor={anchor}
          className="rounded border border-white/20 bg-white/5 px-1 leading-4 text-muted"
        >
          ref ●
        </span>
      ) : (
        <span className={b.value.startsWith("⟨") ? "italic text-muted" : "text-amber-300"}>
          {b.value}
        </span>
      )}
    </div>
  );
}

const KIND_STYLE: Record<HeapObj["kind"], { border: string; tag: string }> = {
  function: { border: "rgba(250,204,21,0.55)", tag: "ƒn" },
  environment: { border: "rgba(52,211,153,0.55)", tag: "env" },
  object: { border: "rgba(96,165,250,0.5)", tag: "obj" },
  array: { border: "rgba(244,114,182,0.5)", tag: "arr" },
};

function HeapBlob({
  o,
  highlighted,
  gcPhase,
  onClick,
  ref,
}: {
  o: HeapObj;
  highlighted: boolean;
  gcPhase: "idle" | "mark" | "sweep";
  onClick: () => void;
  /** Forwarded so AnimatePresence popLayout can measure exiting blobs. */
  ref?: React.Ref<HTMLButtonElement>;
}) {
  const st = KIND_STYLE[o.kind];
  const marking = gcPhase !== "idle";
  return (
    <motion.button
      ref={ref}
      layout
      layoutId={`blob-${o.id}`}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{
        opacity: o.doomed ? 0.45 : marking && !o.marked ? 0.65 : 1,
        scale: 1,
      }}
      exit={{ opacity: 0, scale: 0.3, filter: "blur(4px)" }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      onClick={onClick}
      data-anchor={`h:${o.id}`}
      className={`relative w-[128px] rounded-xl border bg-black/40 p-2 text-left backdrop-blur transition-shadow ${
        o.doomed ? "grayscale" : ""
      } ${highlighted ? "glow" : ""}`}
      style={{
        borderColor: o.doomed
          ? "rgba(248,113,113,0.9)"
          : o.marked
            ? "var(--accent)"
            : st.border,
        boxShadow: o.marked && marking ? "0 0 18px -4px var(--accent)" : undefined,
      }}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="truncate font-mono text-[11px] text-foreground">{o.label}</span>
        <span
          className="rounded px-1 font-mono text-[9px] uppercase text-black"
          style={{ background: o.doomed ? "#f87171" : st.border }}
        >
          {st.tag}
        </span>
      </div>
      {o.props.length > 0 && (
        <div className="mt-1 space-y-0.5 border-t border-white/10 pt-1">
          {o.props.map((p) => (
            <BindingRow key={p.name} b={p} anchor={`hp:${o.id}:${p.name}`} />
          ))}
        </div>
      )}
      {(o.rootRef || o.marked || o.doomed) && marking && (
        <div className="absolute -top-2 left-2 flex gap-1">
          {o.rootRef && (
            <span className="pulse rounded bg-emerald-400 px-1 font-mono text-[9px] font-bold text-black">
              ROOT
            </span>
          )}
          {o.marked && !o.rootRef && (
            <span className="rounded px-1 font-mono text-[9px] font-bold text-black" style={{ background: "var(--accent)" }}>
              ✓ MARKED
            </span>
          )}
          {o.doomed && (
            <span className="pulse rounded bg-red-400 px-1 font-mono text-[9px] font-bold text-black">
              UNREACHABLE
            </span>
          )}
        </div>
      )}
    </motion.button>
  );
}

/* ------------------------------------------------------------------ */
/* The stage                                                           */
/* ------------------------------------------------------------------ */

export function JsStage({
  scenario,
  step,
  accent,
}: {
  scenario: JsScenario;
  step: JsStep;
  accent: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const s = step.state;
  const hl = step.highlight ?? [];

  // Derive reference arrows purely from the current snapshot.
  const arrows: ArrowSpec[] = [];
  const marking = s.gcPhase === "mark";
  for (const f of s.frames) {
    for (const v of f.vars) {
      if (v.ref) arrows.push({ from: `f:${f.id}:${v.name}`, to: `h:${v.ref}`, active: marking });
    }
  }
  for (const o of s.heap) {
    for (const p of o.props) {
      if (p.ref) arrows.push({ from: `hp:${o.id}:${p.name}`, to: `h:${p.ref}`, active: marking });
    }
  }

  const selectedObj = s.heap.find((o) => o.id === selected);

  return (
    <div ref={hostRef} className="relative h-full w-full overflow-auto p-3">
      <ArrowLayer hostRef={hostRef} arrows={arrows} accent={accent} />
      <LayoutGroup id={`js-${scenario.id}`}>
        <div className="grid h-full min-h-[520px] grid-cols-1 gap-3 md:grid-cols-[minmax(230px,290px)_minmax(190px,230px)_1fr]">
          {/* Source */}
          <div className="glass flex min-h-0 flex-col p-3">
            <LaneTitle>Program</LaneTitle>
            <div className="min-h-0 flex-1 overflow-auto">
              <CodeBlock
                code={scenario.source.code}
                language="js"
                title={scenario.source.title}
                highlightLines={s.line ? [s.line] : []}
              />
            </div>
            {/* Console */}
            <div className="mt-3">
              <LaneTitle>Console</LaneTitle>
              <div className="flex min-h-[34px] flex-wrap gap-1.5 rounded-lg border border-line bg-black/50 p-2">
                <AnimatePresence>
                  {s.consoleOut.map((line, i) => (
                    <motion.span
                      key={`out-${i}`}
                      initial={{ opacity: 0, y: 8, scale: 0.8 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300"
                    >
                      &gt; {line}
                    </motion.span>
                  ))}
                </AnimatePresence>
                {s.consoleOut.length === 0 && (
                  <span className="font-mono text-[11px] text-muted/60">(empty)</span>
                )}
              </div>
            </div>
          </div>

          {/* Call stack */}
          <div className="glass flex min-h-0 flex-col p-3">
            <LaneTitle>
              Call stack{" "}
              {s.gcPhase !== "idle" && (
                <span className="pulse ml-1 rounded bg-emerald-400 px-1 font-mono text-[9px] font-bold text-black">
                  ROOTS
                </span>
              )}
            </LaneTitle>
            <div className="flex min-h-0 flex-1 flex-col-reverse justify-start gap-2 overflow-y-auto pt-4">
              <AnimatePresence mode="popLayout">
                {s.frames.map((f, i) => {
                  const top = i === s.frames.length - 1;
                  return (
                    <motion.div
                      key={f.id}
                      layout
                      initial={{ opacity: 0, y: -22, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -34, scale: 0.9, transition: { duration: 0.35 } }}
                      transition={{ type: "spring", stiffness: 380, damping: 28 }}
                      className={`rounded-lg border p-2 ${hl.includes(f.id) ? "glow" : ""}`}
                      style={{
                        borderColor: top ? "var(--accent)" : "rgba(255,255,255,0.14)",
                        background: top ? "color-mix(in srgb, var(--accent) 10%, transparent)" : "rgba(255,255,255,0.03)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-mono text-[11px] font-semibold">{f.fn}</span>
                        {top && (
                          <span className="rounded px-1 font-mono text-[9px] font-bold text-black" style={{ background: "var(--accent)" }}>
                            RUN
                          </span>
                        )}
                      </div>
                      {f.note && <div className="text-[10px] text-muted">{f.note}</div>}
                      {f.vars.length > 0 && (
                        <div className="mt-1 space-y-0.5 border-t border-white/10 pt-1">
                          {f.vars.map((v) => (
                            <BindingRow key={v.name} b={v} anchor={`f:${f.id}:${v.name}`} />
                          ))}
                        </div>
                      )}
                      {f.returning && (
                        <div className="mt-1 rounded bg-white/10 px-1 py-0.5 font-mono text-[10px] text-amber-300">
                          return {f.returning}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
            <div className="mt-2 border-t border-line pt-1 text-center font-mono text-[9px] uppercase tracking-widest text-muted/60">
              stack grows upward ↑
            </div>
          </div>

          {/* Heap + scope chain */}
          <div className="flex min-h-0 flex-col gap-3">
            <div className="glass relative min-h-0 flex-1 overflow-y-auto p-3">
              <LaneTitle>
                Heap
                {s.gcPhase === "mark" && (
                  <span className="pulse ml-2 rounded px-1.5 font-mono text-[9px] font-bold text-black" style={{ background: "var(--accent)" }}>
                    MARK PHASE
                  </span>
                )}
                {s.gcPhase === "sweep" && (
                  <span className="pulse ml-2 rounded bg-red-400 px-1.5 font-mono text-[9px] font-bold text-black">
                    SWEEP PHASE
                  </span>
                )}
              </LaneTitle>
              <div className="flex flex-wrap content-start items-start gap-x-6 gap-y-5 pt-2">
                <AnimatePresence mode="popLayout">
                  {s.heap.map((o) => (
                    <HeapBlob
                      key={o.id}
                      o={o}
                      gcPhase={s.gcPhase}
                      highlighted={hl.includes(o.id)}
                      onClick={() => setSelected((cur) => (cur === o.id ? null : o.id))}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </div>

            {/* Scope chain */}
            <div className="glass p-3">
              <LaneTitle>
                Scope chain of the running frame
                {s.lookup && (
                  <span className="ml-2 font-mono text-[10px] normal-case tracking-normal accent-text">
                    resolving “{s.lookup}”…
                  </span>
                )}
              </LaneTitle>
              <div className="flex flex-wrap items-center gap-1.5">
                {s.chain.map((link, i) => (
                  <div key={link.id} className="flex items-center gap-1.5">
                    {i > 0 && <span className="text-muted">→</span>}
                    <motion.div
                      layout
                      animate={{
                        scale: link.hit ? 1.06 : 1,
                      }}
                      className={`rounded-lg border px-2 py-1 ${link.visited && !link.hit ? "pulse" : ""}`}
                      style={{
                        borderColor: link.hit
                          ? "#34d399"
                          : link.visited
                            ? "var(--accent)"
                            : "rgba(255,255,255,0.14)",
                        background: link.hit ? "rgba(52,211,153,0.12)" : "rgba(255,255,255,0.03)",
                      }}
                    >
                      <div className="font-mono text-[10px] font-semibold">
                        {link.label}
                        {link.hit && <span className="ml-1 text-emerald-300">✓ {s.lookup}</span>}
                      </div>
                      {link.vars.length > 0 && (
                        <div className="font-mono text-[9px] text-muted">{link.vars.join(" · ")}</div>
                      )}
                    </motion.div>
                  </div>
                ))}
                {s.chain.length === 0 && (
                  <span className="font-mono text-[11px] text-muted/60">(no active context)</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </LayoutGroup>

      {/* Detail popover for a clicked heap object */}
      <AnimatePresence>
        {selectedObj && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="glass absolute bottom-4 right-4 z-20 w-64 p-3"
            style={{ borderColor: "var(--accent)" }}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs font-bold accent-text">{selectedObj.label}</div>
                <div className="text-[10px] uppercase tracking-widest text-muted">
                  heap · {selectedObj.kind} · id {selectedObj.id}
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="rounded px-1 text-muted hover:bg-white/10 hover:text-foreground"
              >
                ✕
              </button>
            </div>
            <div className="mt-2 space-y-1 border-t border-line pt-2">
              {selectedObj.props.length === 0 && (
                <div className="font-mono text-[11px] text-muted">(no own properties yet)</div>
              )}
              {selectedObj.props.map((p) => (
                <div key={p.name} className="flex justify-between font-mono text-[11px]">
                  <span className="text-sky-300">{p.name}</span>
                  <span className="text-emerald-300">{p.ref ? `→ ${p.ref}` : p.value}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-muted">
              {selectedObj.kind === "environment"
                ? "An environment record promoted to the heap because a closure captured it. It lives as long as any function's [[Environment]] can reach it."
                : selectedObj.kind === "function"
                  ? "Function objects carry compiled code plus an [[Environment]] pointer to the scope where they were defined."
                  : "A plain heap allocation. It survives garbage collection only while some chain of references from a root reaches it."}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
