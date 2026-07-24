"use client";

import { useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { CodeBlock } from "@/components/CodeBlock";
import type { Chip, ELScenario, ELStep, Pointer } from "./sim";

/* ------------------------------------------------------------------ */
/* Chips — shared layoutIds make callbacks fly between lanes           */
/* ------------------------------------------------------------------ */

function ChipView({
  c,
  tone = "default",
  ref,
}: {
  c: Chip;
  tone?: "default" | "hot";
  /** Forwarded so AnimatePresence popLayout can measure exiting chips. */
  ref?: React.Ref<HTMLDivElement>;
}) {
  return (
    <motion.div
      ref={ref}
      layout
      layoutId={c.id}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.5 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className="flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[11px] leading-tight"
      style={{
        borderColor: tone === "hot" ? "var(--accent)" : "rgba(255,255,255,0.16)",
        background:
          tone === "hot"
            ? "color-mix(in srgb, var(--accent) 14%, rgba(0,0,0,0.5))"
            : "rgba(255,255,255,0.05)",
      }}
    >
      <span aria-hidden>{c.icon}</span>
      <span className="truncate">{c.label}</span>
      {c.note && <span className="shrink-0 text-[9px] text-muted">{c.note}</span>}
    </motion.div>
  );
}

function LaneShell({
  title,
  active,
  children,
  className = "",
  hint,
}: {
  title: string;
  active?: boolean;
  children: React.ReactNode;
  className?: string;
  hint?: string;
}) {
  return (
    <div
      className={`glass flex flex-col p-2 transition-shadow ${active ? "glow" : ""} ${className}`}
      style={active ? { borderColor: "var(--accent)" } : undefined}
    >
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span
          className="text-[10px] font-semibold uppercase tracking-[0.16em]"
          style={{ color: active ? "var(--accent)" : "var(--muted)" }}
        >
          {title}
        </span>
        {hint && <span className="truncate text-[9px] text-muted/70">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function QueueLane({
  title,
  chips,
  active,
  hint,
  empty,
}: {
  title: string;
  chips: Chip[];
  active: boolean;
  hint?: string;
  empty: string;
}) {
  return (
    <LaneShell title={title} active={active} hint={hint} className="min-h-[58px]">
      <div className="flex min-h-[26px] flex-wrap items-center gap-1.5">
        <AnimatePresence mode="popLayout">
          {chips.map((c) => (
            <ChipView key={c.id} c={c} tone={active ? "hot" : "default"} />
          ))}
        </AnimatePresence>
        {chips.length === 0 && (
          <span className="font-mono text-[10px] text-muted/50">{empty}</span>
        )}
      </div>
    </LaneShell>
  );
}

/* ------------------------------------------------------------------ */
/* The rotating loop selector                                          */
/* ------------------------------------------------------------------ */

const DIAL_ANGLE: Record<Pointer, number> = {
  task: -38,
  micro: 0,
  raf: 38,
  render: 80,
  idle: 180,
};

const DIAL_LABEL: Record<Pointer, string> = {
  task: "run one task",
  micro: "drain ALL microtasks",
  raf: "flush rAF queue",
  render: "update rendering",
  idle: "idle — waiting",
};

function LoopDial({ pointer }: { pointer: Pointer }) {
  return (
    <div className="flex w-[92px] shrink-0 flex-col items-center justify-center gap-1.5">
      <div
        className="relative flex h-[72px] w-[72px] items-center justify-center rounded-full border"
        style={{
          borderColor: pointer === "idle" ? "rgba(255,255,255,0.15)" : "var(--accent)",
          boxShadow: pointer === "idle" ? undefined : "0 0 20px -6px var(--accent)",
        }}
      >
        <span className="absolute font-mono text-[9px] uppercase tracking-widest text-muted/70">
          loop
        </span>
        <motion.div
          className="absolute inset-0 flex items-center"
          animate={{ rotate: DIAL_ANGLE[pointer] }}
          transition={{ type: "spring", stiffness: 120, damping: 16 }}
        >
          <div
            className="absolute right-[-4px] top-1/2 h-[2px] w-[26px] -translate-y-1/2"
            style={{ background: pointer === "idle" ? "rgba(255,255,255,0.25)" : "var(--accent)" }}
          >
            <span
              className="absolute -right-1.5 -top-[4px] text-[10px]"
              style={{ color: pointer === "idle" ? "rgba(255,255,255,0.3)" : "var(--accent)" }}
            >
              ▶
            </span>
          </div>
        </motion.div>
      </div>
      <div className="text-center font-mono text-[9px] leading-tight text-muted">
        {DIAL_LABEL[pointer]}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Render pipeline strip                                               */
/* ------------------------------------------------------------------ */

const RENDER_STAGES = ["style", "layout", "paint", "composite"] as const;

function RenderStrip({
  active,
  rafActive,
  accent,
}: {
  active: boolean;
  rafActive: boolean;
  accent: string;
}) {
  return (
    <LaneShell
      title="Render pipeline"
      active={active}
      hint="once per frame, only after microtasks drain"
      className="flex-1"
    >
      <div className="flex items-center gap-1.5">
        <div
          className={`rounded-md border px-2 py-1 font-mono text-[10px] ${rafActive ? "pulse" : ""}`}
          style={{
            borderColor: rafActive ? "var(--accent)" : "rgba(255,255,255,0.14)",
            color: rafActive ? "var(--accent)" : "var(--muted)",
          }}
        >
          🎞 rAF
        </div>
        <span className="text-muted/50">│</span>
        {RENDER_STAGES.map((stage, i) => (
          <div key={stage} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-muted/60">→</span>}
            <motion.div
              className="rounded-md border px-2 py-1 font-mono text-[10px]"
              animate={
                active
                  ? {
                      borderColor: accent,
                      color: "#0a0a12",
                      backgroundColor: accent,
                      transition: { delay: i * 0.35 },
                    }
                  : {
                      borderColor: "rgba(255,255,255,0.14)",
                      color: "#8b8ba3",
                      backgroundColor: "rgba(10,10,18,0)",
                    }
              }
            >
              {stage}
            </motion.div>
          </div>
        ))}
      </div>
    </LaneShell>
  );
}

/* ------------------------------------------------------------------ */
/* Predict-the-output panel                                            */
/* ------------------------------------------------------------------ */

function PredictPanel({ scenario, onClose }: { scenario: ELScenario; onClose: () => void }) {
  const [revealed, setRevealed] = useState(0);
  const total = scenario.finalOutput.length;
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      className="glass absolute right-3 top-12 z-30 w-[300px] p-3"
      style={{ borderColor: "var(--accent)" }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-bold accent-text">🔮 Predict the output</div>
          <p className="mt-1 text-[11px] leading-snug text-muted">
            Read the program, write down the order you expect on paper (or in your head), then
            reveal the real console output one line at a time.
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded px-1 text-muted hover:bg-white/10 hover:text-foreground"
        >
          ✕
        </button>
      </div>
      <div className="mt-2 max-h-44 overflow-auto">
        <CodeBlock code={scenario.source[0].code} language="js" />
      </div>
      <div className="mt-2 space-y-1">
        {scenario.finalOutput.map((line, i) => (
          <div
            key={i}
            className="flex items-center gap-2 rounded border border-line bg-black/40 px-2 py-1 font-mono text-[11px]"
          >
            <span className="text-muted/60">{i + 1}.</span>
            {i < revealed ? (
              <motion.span
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-emerald-300"
              >
                {line}
              </motion.span>
            ) : (
              <span className="tracking-widest text-muted/50">••••••••</span>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <button
          onClick={() => setRevealed((r) => Math.min(total, r + 1))}
          disabled={revealed >= total}
          className="flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-40"
          style={{ background: "var(--accent)" }}
        >
          {revealed >= total ? "All revealed" : `Reveal line ${revealed + 1}`}
        </button>
        <button
          onClick={() => setRevealed(0)}
          className="rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5"
        >
          Reset
        </button>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* The stage                                                           */
/* ------------------------------------------------------------------ */

export function EventLoopStage({
  scenario,
  step,
  accent,
}: {
  scenario: ELScenario;
  step: ELStep;
  accent: string;
}) {
  const [predictOpen, setPredictOpen] = useState(false);
  const s = step.state;

  return (
    <div className="relative h-full w-full overflow-auto p-3">
      <button
        onClick={() => setPredictOpen((o) => !o)}
        className="absolute right-3 top-3 z-30 rounded-lg border border-line bg-black/60 px-2.5 py-1.5 text-xs backdrop-blur transition hover:bg-white/10"
      >
        🔮 Predict the output
      </button>
      <AnimatePresence>
        {predictOpen && (
          <PredictPanel
            key={scenario.id}
            scenario={scenario}
            onClose={() => setPredictOpen(false)}
          />
        )}
      </AnimatePresence>

      <LayoutGroup id={`el-${scenario.id}`}>
        <div className="grid h-full min-h-[540px] grid-cols-1 gap-2.5 lg:grid-cols-[minmax(240px,300px)_1fr]">
          {/* Source + console */}
          <div className="flex min-h-0 flex-col gap-2.5">
            <div className="glass min-h-0 flex-1 overflow-auto p-2.5">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                Program
              </div>
              <CodeBlock
                code={scenario.source[0].code}
                language="js"
                title={scenario.source[0].title}
                highlightLines={s.line ? [s.line] : []}
              />
            </div>
            <LaneShell title="Console output" className="shrink-0">
              <div className="flex min-h-[30px] flex-col gap-1">
                <AnimatePresence>
                  {s.consoleOutput.map((line, i) => (
                    <motion.div
                      key={`${i}-${line}`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="rounded bg-black/50 px-2 py-0.5 font-mono text-[11px] text-emerald-300"
                    >
                      <span className="mr-2 text-muted/50">{i + 1}</span>&gt; {line}
                    </motion.div>
                  ))}
                </AnimatePresence>
                {s.consoleOutput.length === 0 && (
                  <span className="font-mono text-[10px] text-muted/50">(nothing yet)</span>
                )}
              </div>
            </LaneShell>
          </div>

          {/* Machinery */}
          <div className="flex min-h-0 flex-col gap-2.5">
            <div className="grid flex-1 grid-cols-[minmax(150px,190px)_1fr] gap-2.5">
              {/* Call stack */}
              <LaneShell
                title="Call stack"
                active={s.stack.length > 0}
                className="min-h-[220px]"
              >
                <div className="flex min-h-0 flex-1 flex-col-reverse justify-start gap-1.5 overflow-y-auto pt-2">
                  <AnimatePresence mode="popLayout">
                    {s.stack.map((c) => (
                      <ChipView key={c.id} c={c} tone="hot" />
                    ))}
                  </AnimatePresence>
                  {s.stack.length === 0 && (
                    <div className="pb-1 text-center font-mono text-[10px] text-muted/50">
                      (empty — the loop may proceed)
                    </div>
                  )}
                </div>
                <div className="mt-1.5 border-t border-line pt-1 text-center font-mono text-[8px] uppercase tracking-widest text-muted/50">
                  one frame at a time ↑
                </div>
              </LaneShell>

              {/* Shelf + queues */}
              <div className="flex min-h-0 flex-col gap-2.5">
                <LaneShell
                  title="Web APIs"
                  hint="timers · fetch · observers — browser threads, not JS"
                  className="min-h-[54px]"
                >
                  <div className="flex min-h-[26px] flex-wrap items-center gap-1.5">
                    <AnimatePresence mode="popLayout">
                      {s.webApis.map((c) => (
                        <ChipView key={c.id} c={c} />
                      ))}
                    </AnimatePresence>
                    {s.webApis.length === 0 && (
                      <span className="font-mono text-[10px] text-muted/50">
                        (shelf empty)
                      </span>
                    )}
                  </div>
                </LaneShell>

                <div className="flex flex-1 items-stretch gap-2">
                  <div className="flex items-center">
                    <LoopDial pointer={s.pointer} />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <QueueLane
                      title="Task queue (macrotasks)"
                      chips={s.taskQueue}
                      active={s.pointer === "task"}
                      hint="timers · I/O · events — one per loop turn"
                      empty="(no tasks waiting)"
                    />
                    <QueueLane
                      title="Microtask queue"
                      chips={s.microtaskQueue}
                      active={s.pointer === "micro"}
                      hint="promises · queueMicrotask — drained fully"
                      empty="(empty)"
                    />
                    <QueueLane
                      title="rAF callbacks"
                      chips={s.rafQueue}
                      active={s.pointer === "raf"}
                      hint="run once per frame, before style/layout"
                      empty="(none registered)"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5">
              <RenderStrip active={s.rendering} rafActive={s.pointer === "raf"} accent={accent} />
            </div>
          </div>
        </div>
      </LayoutGroup>
    </div>
  );
}
