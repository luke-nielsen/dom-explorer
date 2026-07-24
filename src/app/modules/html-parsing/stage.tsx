"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { NodeKind, ParseFrame, Scenario, Token, TreeNode } from "./data";

/* ------------------------------------------------------------------ */
/* Token styling                                                      */
/* ------------------------------------------------------------------ */

const TOKEN_STYLE: Record<Token["kind"], { bg: string; border: string; tag: string }> = {
  doctype: { bg: "rgba(167,139,250,0.15)", border: "rgba(167,139,250,0.5)", tag: "DOCTYPE" },
  start: { bg: "rgba(34,211,238,0.14)", border: "rgba(34,211,238,0.55)", tag: "StartTag" },
  end: { bg: "rgba(34,211,238,0.05)", border: "rgba(34,211,238,0.3)", tag: "EndTag" },
  char: { bg: "rgba(255,255,255,0.06)", border: "rgba(255,255,255,0.2)", tag: "Chars" },
  comment: { bg: "rgba(139,139,163,0.12)", border: "rgba(139,139,163,0.4)", tag: "Comment" },
  eof: { bg: "rgba(248,113,113,0.12)", border: "rgba(248,113,113,0.5)", tag: "EOF" },
};

function TokenChip({ token, latest }: { token: Token; latest: boolean }) {
  const s = TOKEN_STYLE[token.kind];
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -16, scale: 0.85 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.7 }}
      transition={{ type: "spring", stiffness: 400, damping: 26 }}
      className="flex shrink-0 flex-col rounded-md border px-2 py-1 font-mono text-[10px] leading-tight"
      style={{
        background: s.bg,
        borderColor: s.border,
        boxShadow: latest ? `0 0 14px -2px ${s.border}` : undefined,
      }}
    >
      <span className="text-[9px] uppercase tracking-wider text-muted">{s.tag}</span>
      <span className="max-w-[130px] truncate text-foreground">
        {token.kind === "char" ? `"${token.text}"` : token.kind === "eof" ? "∅" : token.text}
        {token.attrs?.map(([k, v]) => (
          <span key={k} className="text-muted">
            {" "}
            {k}=&quot;{v}&quot;
          </span>
        ))}
      </span>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Source lane with read-head                                         */
/* ------------------------------------------------------------------ */

function SourceLane({ scenario, frame }: { scenario: Scenario; frame: ParseFrame }) {
  const { source, chunks } = scenario;
  const cursor = frame.cursor;

  const charClass = (i: number): string => {
    // In streaming scenarios, characters of unarrived chunks are invisible bytes.
    if (chunks && frame.chunkStatus) {
      const chunk = chunks.findIndex((c) => i >= c.from && i < c.to);
      if (chunk >= 0 && frame.chunkStatus[chunk] === "pending") return "pending";
    }
    if (!cursor) return "idle";
    if (i >= cursor[0] && i < cursor[1]) return "active";
    if (i < cursor[0]) return "consumed";
    return "idle";
  };

  return (
    <div className="glass shrink-0 p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">
          Byte stream → Tokenizer
        </span>
        <AnimatePresence mode="popLayout">
          <motion.span
            key={frame.state}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="rounded-full border px-2 py-0.5 font-mono text-[10px]"
            style={{ borderColor: "var(--accent)", color: "var(--accent)" }}
          >
            state: {frame.state}
          </motion.span>
        </AnimatePresence>
        <AnimatePresence mode="popLayout">
          <motion.span
            key={frame.mode}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="rounded-full border border-line px-2 py-0.5 font-mono text-[10px] text-muted"
          >
            mode: {frame.mode}
          </motion.span>
        </AnimatePresence>
        {frame.blocked && (
          <motion.span
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="pulse rounded-full border border-red-400/70 bg-red-400/10 px-2 py-0.5 font-mono text-[10px] text-red-300"
          >
            ⏸ PARSER BLOCKED
          </motion.span>
        )}
      </div>

      {chunks && frame.chunkStatus && (
        <div className="mb-2 flex gap-1.5">
          {chunks.map((c, i) => {
            const arrived = frame.chunkStatus?.[i] === "arrived";
            return (
              <motion.div
                key={c.id}
                animate={{
                  opacity: arrived ? 1 : 0.45,
                  borderColor: arrived ? "var(--accent)" : "rgba(255,255,255,0.15)",
                }}
                className="flex-1 rounded-md border border-dashed px-2 py-1 text-center font-mono text-[10px]"
                style={{ color: arrived ? "var(--accent)" : "var(--muted)" }}
              >
                {arrived ? "▣" : "▢"} {c.label} {arrived ? "· arrived" : "· in flight"}
              </motion.div>
            );
          })}
        </div>
      )}

      <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono text-[12px] leading-relaxed">
        {source.split("").map((ch, i) => {
          const cls = charClass(i);
          return (
            <span
              key={i}
              className="transition-colors duration-200"
              style={
                cls === "active"
                  ? {
                      background: "color-mix(in srgb, var(--accent) 28%, transparent)",
                      color: "var(--accent)",
                      borderRadius: 2,
                    }
                  : cls === "consumed"
                    ? { color: "rgba(232,232,242,0.32)" }
                    : cls === "pending"
                      ? { color: "rgba(232,232,242,0.1)" }
                      : { color: "rgba(232,232,242,0.8)" }
              }
            >
              {cls === "pending" ? "▒" : ch}
            </span>
          );
        })}
        {cursor && (
          <motion.span
            layoutId="read-head"
            className="inline-block h-[1.1em] w-[2px] translate-y-[3px]"
            style={{ background: "var(--accent)", boxShadow: "0 0 8px var(--accent)" }}
          />
        )}
      </pre>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Token stream lane                                                  */
/* ------------------------------------------------------------------ */

function TokenLane({ scenario, frame }: { scenario: Scenario; frame: ParseFrame }) {
  const laneRef = useRef<HTMLDivElement>(null);
  const tokens = scenario.tokens.slice(0, frame.tokenCount);

  useEffect(() => {
    const el = laneRef.current;
    if (el) el.scrollTo({ left: el.scrollWidth, behavior: "smooth" });
  }, [frame.tokenCount]);

  return (
    <div className="glass relative shrink-0 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">
          Token stream → Tree builder
        </span>
        <span className="font-mono text-[10px] text-muted">{tokens.length} emitted</span>
      </div>
      <div ref={laneRef} className="flex min-h-[46px] items-stretch gap-1.5 overflow-x-auto pb-1">
        <AnimatePresence mode="popLayout">
          {tokens.length === 0 && (
            <motion.span
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="self-center text-xs text-muted"
            >
              No tokens yet — the tokenizer is waiting for input…
            </motion.span>
          )}
          {tokens.map((t, i) => (
            <TokenChip key={i} token={t} latest={i === tokens.length - 1} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DOM tree panel                                                     */
/* ------------------------------------------------------------------ */

const NODE_COLOR: Record<NodeKind, string> = {
  doc: "rgba(255,255,255,0.5)",
  doctype: "#a78bfa",
  el: "var(--accent)",
  text: "#e8e8f2",
  comment: "#8b8ba3",
};

function TreeNodeView({
  node,
  frame,
  depth,
}: {
  node: TreeNode;
  frame: ParseFrame;
  depth: number;
}) {
  const present = frame.present.includes(node.id);
  if (!present) return null;
  const flag = frame.flags[node.id];
  const label = frame.labels?.[node.id] ?? node.label;
  const highlighted = frame.highlight?.includes(node.id);
  const onStack = node.kind === "el" && frame.stack.includes(node.label.split(" ")[0]) &&
    frame.stack.length > 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 28 }}
    >
      <div className="flex items-center gap-1.5 py-0.5" style={{ paddingLeft: depth * 16 }}>
        {depth > 0 && <span className="text-line">└</span>}
        <motion.span
          layout
          animate={{
            boxShadow: highlighted
              ? "0 0 16px -2px var(--accent)"
              : "0 0 0px transparent",
          }}
          className="rounded-md border px-1.5 py-0.5 font-mono text-[11px]"
          style={{
            borderColor: highlighted
              ? "var(--accent)"
              : onStack
                ? "color-mix(in srgb, var(--accent) 40%, transparent)"
                : "rgba(255,255,255,0.12)",
            color: NODE_COLOR[node.kind],
            background: highlighted
              ? "color-mix(in srgb, var(--accent) 14%, transparent)"
              : "rgba(255,255,255,0.03)",
          }}
        >
          {node.kind === "el" ? `<${label}>` : label}
        </motion.span>
        {flag && flag !== "new" && (
          <motion.span
            initial={{ scale: 0, rotate: -12 }}
            animate={{ scale: 1, rotate: 0 }}
            className={`rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wide ${
              flag === "implied"
                ? "bg-violet-400/20 text-violet-300"
                : "bg-amber-400/20 text-amber-300"
            }`}
          >
            {flag}
          </motion.span>
        )}
      </div>
      {node.children?.map((c) => (
        <TreeNodeView key={c.id} node={c} frame={frame} depth={depth + 1} />
      ))}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Open-elements stack                                                */
/* ------------------------------------------------------------------ */

function StackPanel({ frame }: { frame: ParseFrame }) {
  const stack = [...frame.stack].reverse(); // top of stack first
  return (
    <div className="glass flex-1 p-3">
      <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted">
        Open elements (stack)
      </div>
      <div className="flex flex-col gap-1">
        <AnimatePresence mode="popLayout">
          {stack.length === 0 && (
            <motion.div
              key="empty-stack"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-md border border-dashed border-line px-2 py-1.5 text-center text-[10px] text-muted"
            >
              empty
            </motion.div>
          )}
          {stack.map((el, i) => (
            <motion.div
              key={`${el}-${stack.length - i}`}
              layout
              initial={{ opacity: 0, y: -14, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 380, damping: 26 }}
              className="flex items-center justify-between rounded-md border px-2 py-1.5 font-mono text-[11px]"
              style={{
                borderColor:
                  i === 0 ? "var(--accent)" : "rgba(255,255,255,0.12)",
                background:
                  i === 0
                    ? "color-mix(in srgb, var(--accent) 12%, transparent)"
                    : "rgba(255,255,255,0.03)",
                color: i === 0 ? "var(--accent)" : "var(--foreground)",
              }}
            >
              <span>&lt;{el}&gt;</span>
              {i === 0 && <span className="text-[9px] uppercase tracking-wide">← top</span>}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-muted">
        New nodes attach under the top of this stack.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Note / fix-up callout                                              */
/* ------------------------------------------------------------------ */

function NotePanel({ frame }: { frame: ParseFrame }) {
  const note = frame.note;
  return (
    <AnimatePresence mode="wait">
      {note && (
        <motion.div
          key={frame.id}
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          className="glass shrink-0 p-3"
          style={{
            borderColor:
              note.kind === "fix"
                ? "rgba(251,191,36,0.5)"
                : note.kind === "block"
                  ? "rgba(248,113,113,0.5)"
                  : "color-mix(in srgb, var(--accent) 50%, transparent)",
          }}
        >
          <div
            className="mb-1 text-[10px] font-bold uppercase tracking-widest"
            style={{
              color:
                note.kind === "fix"
                  ? "#fbbf24"
                  : note.kind === "block"
                    ? "#f87171"
                    : "var(--accent)",
            }}
          >
            {note.kind === "fix" ? "🔧 " : note.kind === "block" ? "⛔ " : "💡 "}
            {note.title}
          </div>
          <p className="text-[11px] leading-relaxed text-foreground/85">{note.text}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Stage                                                              */
/* ------------------------------------------------------------------ */

export function ParserStage({ scenario, frame }: { scenario: Scenario; frame: ParseFrame }) {
  const [showLegend, setShowLegend] = useState(false);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 md:p-4">
      <SourceLane scenario={scenario} frame={frame} />

      {/* flow arrow */}
      <div className="flex shrink-0 items-center justify-center gap-2 text-[10px] text-muted">
        <motion.span
          animate={{ y: [0, 3, 0] }}
          transition={{ repeat: Infinity, duration: 1.6 }}
          style={{ color: "var(--accent)" }}
        >
          ▼
        </motion.span>
        tokens flow down
        <motion.span
          animate={{ y: [0, 3, 0] }}
          transition={{ repeat: Infinity, duration: 1.6, delay: 0.3 }}
          style={{ color: "var(--accent)" }}
        >
          ▼
        </motion.span>
      </div>

      <TokenLane scenario={scenario} frame={frame} />

      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[1fr_230px]">
        <div className="glass relative overflow-y-auto p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">
              DOM tree
            </span>
            <button
              onClick={() => setShowLegend((s) => !s)}
              className="rounded border border-line px-1.5 py-0.5 text-[9px] text-muted hover:bg-white/5"
            >
              legend
            </button>
          </div>
          {showLegend && (
            <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-[9px] text-muted">
              <span><span style={{ color: NODE_COLOR.el }}>■</span> element</span>
              <span><span style={{ color: NODE_COLOR.text }}>■</span> text</span>
              <span><span style={{ color: NODE_COLOR.doctype }}>■</span> doctype</span>
              <span><span style={{ color: NODE_COLOR.comment }}>■</span> comment</span>
              <span className="text-violet-300">implied = invented by parser</span>
              <span className="text-amber-300">repaired = auto-closed</span>
            </div>
          )}
          <TreeNodeView node={scenario.tree} frame={frame} depth={0} />
        </div>
        <div className="flex flex-col gap-3">
          <StackPanel frame={frame} />
          <NotePanel frame={frame} />
        </div>
      </div>
    </div>
  );
}
