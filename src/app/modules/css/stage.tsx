"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AUTHOR_CSS,
  COMPUTED,
  DOM,
  MATCHED,
  RULES,
  childrenOf,
  elLabel,
  type CssFrame,
  type DomEl,
} from "./data";

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function SpecTuple({ spec, dim }: { spec: [number, number, number]; dim?: boolean }) {
  const colors = ["#f472b6", "#a78bfa", "#22d3ee"];
  return (
    <span className={`inline-flex items-center gap-px font-mono text-[10px] ${dim ? "opacity-40" : ""}`}>
      (
      {spec.map((n, i) => (
        <span key={i}>
          <span style={{ color: colors[i] }}>{n}</span>
          {i < 2 && <span className="text-muted">,</span>}
        </span>
      ))}
      )
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* DOM tree (left panel, clickable)                                   */
/* ------------------------------------------------------------------ */

function DomNode({
  el,
  frame,
  depth,
  selected,
  onSelect,
}: {
  el: DomEl;
  frame: CssFrame;
  depth: number;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const kids = childrenOf(el.id);
  const walk = frame.walk;
  const hopIdx = walk?.hops.findIndex((h) => h.el === el.id) ?? -1;
  const hop = hopIdx >= 0 ? walk!.hops[hopIdx] : undefined;
  const isCandidate = walk?.candidateId === el.id || frame.candidates?.includes(el.id);
  const isHighlighted = frame.highlight?.includes(el.id);
  const isFocus = frame.focusEl === el.id;
  const isSelected = selected === el.id;

  // Inheritance chips: flow starts at body (depth 1) and spreads downward.
  const flow = frame.flow;
  const showFlowChips = flow && depth >= 2 && depth <= flow.depth + 1;
  const flowDelay = (depth - 2) * 0.55;

  return (
    <div style={{ paddingLeft: depth === 0 ? 0 : 14 }}>
      <div className="flex flex-wrap items-center gap-1.5 py-[3px]">
        {depth > 0 && <span className="text-[10px] text-muted">└</span>}
        <motion.button
          layout
          onClick={() => onSelect(el.id)}
          animate={{
            boxShadow:
              isHighlighted || isFocus
                ? "0 0 16px -2px var(--accent)"
                : "0 0 0 transparent",
          }}
          className="rounded-md border px-1.5 py-0.5 font-mono text-[11px] transition-colors"
          style={{
            borderColor: isSelected
              ? "#fff"
              : isCandidate
                ? "var(--accent)"
                : isHighlighted || isFocus
                  ? "color-mix(in srgb, var(--accent) 70%, transparent)"
                  : "rgba(255,255,255,0.14)",
            background:
              isHighlighted || isFocus
                ? "color-mix(in srgb, var(--accent) 14%, transparent)"
                : "rgba(255,255,255,0.03)",
            color: isHighlighted || isFocus ? "var(--accent)" : "var(--foreground)",
          }}
          title="Click to inspect matched rules + computed style"
        >
          {elLabel(el)}
        </motion.button>
        {el.text && <span className="text-[10px] italic text-muted">“{el.text}”</span>}

        {/* candidate marker */}
        {isCandidate && !hop && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="rounded bg-white/10 px-1 py-px text-[9px] uppercase tracking-wide accent-text"
          >
            candidate
          </motion.span>
        )}

        {/* walk-up hop badge */}
        {hop && (
          <motion.span
            key={`${frame.id}-${el.id}`}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 + hopIdx * 0.55, type: "spring", stiffness: 400, damping: 20 }}
            className={`rounded px-1.5 py-px font-mono text-[9px] ${
              hop.ok ? "bg-emerald-400/20 text-emerald-300" : "bg-red-400/15 text-red-300"
            }`}
          >
            {hopIdx + 1}. {hop.ok ? "✓ <nav>" : "✗ not <nav>"}
          </motion.span>
        )}

        {/* inheritance chips */}
        {showFlowChips &&
          flow.props.map((p, i) => (
            <motion.span
              key={`${frame.id}-${p}`}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: flowDelay + i * 0.15 }}
              className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-1.5 py-px font-mono text-[9px] text-emerald-300"
            >
              ↓ {p.split(":")[0]}
            </motion.span>
          ))}
        {flow?.blocked && el.id === "body" &&
          flow.blocked.map((p, i) => (
            <motion.span
              key={p}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: [1.15, 1] }}
              transition={{ delay: 0.4 + i * 0.25 }}
              className="rounded-full border border-red-400/40 bg-red-400/10 px-1.5 py-px font-mono text-[9px] text-red-300"
            >
              ⊘ {p.split(":")[0]} stays here
            </motion.span>
          ))}
      </div>
      {kids.map((k) => (
        <DomNode key={k.id} el={k} frame={frame} depth={depth + 1} selected={selected} onSelect={onSelect} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Phase panels (right side)                                          */
/* ------------------------------------------------------------------ */

const CSS_TOKENS = ["ident(body)", "{", "ident(color)", ":", "hash(#475569)", ";", "ident(font-size)", ":", "dim(16px)", ";", "}"];

function ParsePanel({ frame }: { frame: CssFrame }) {
  const count = frame.cssomCount ?? 0;
  const authorRules = RULES.filter((r) => r.origin === "author");
  return (
    <div className="flex h-full flex-col gap-3">
      {frame.showTokens && (
        <div className="glass shrink-0 p-3">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted">
            CSS tokens
          </div>
          <div className="flex flex-wrap gap-1">
            {CSS_TOKENS.map((t, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.12 }}
                className="rounded border border-line bg-white/5 px-1.5 py-0.5 font-mono text-[10px]"
                style={{ color: t.includes("(") ? "var(--accent)" : "var(--muted)" }}
              >
                {t}
              </motion.span>
            ))}
          </div>
        </div>
      )}
      <div className="glass flex-1 overflow-y-auto p-3">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted">
          CSSOM tree
        </div>
        <div className="font-mono text-[11px]">
          <div className="accent-text">CSSStyleSheet · styles.css</div>
          <div className="ml-2 border-l border-line pl-3">
            <AnimatePresence>
              {authorRules.slice(0, count).map((r) => (
                <motion.div
                  key={r.id}
                  layout
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="py-1"
                >
                  <span className="rounded border border-line bg-white/5 px-1.5 py-0.5">
                    CSSStyleRule <span className="accent-text">{r.selector}</span>{" "}
                    <SpecTuple spec={r.spec} />
                  </span>
                  {frame.cssomExpand && (
                    <div className="ml-3 mt-1 border-l border-line pl-3 text-muted">
                      {r.decls.map(([k, v]) => (
                        <motion.div key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                          {k}: <span className="text-foreground/80">{v}</span>;
                        </motion.div>
                      ))}
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
            {count === 0 && <div className="py-1 text-muted">cssRules: [ …parsing ]</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function RulesPanel({ frame }: { frame: CssFrame }) {
  const walk = frame.walk;
  return (
    <div className="glass h-full overflow-y-auto p-3">
      <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted">
        Rules (author + UA)
      </div>
      <div className="space-y-1.5">
        {RULES.map((r) => {
          const isActive = walk?.ruleId === r.id;
          const confirmed = frame.matchedVisible?.includes(r.id);
          return (
            <motion.div
              key={r.id}
              layout
              animate={{
                borderColor: isActive
                  ? "var(--accent)"
                  : confirmed
                    ? "rgba(52,211,153,0.4)"
                    : "rgba(255,255,255,0.1)",
                opacity: walk && !isActive ? 0.45 : 1,
              }}
              className="rounded-md border p-2 font-mono text-[11px]"
              style={{
                background: isActive
                  ? "color-mix(in srgb, var(--accent) 10%, transparent)"
                  : "rgba(255,255,255,0.02)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={isActive ? "accent-text" : ""}>
                  {r.selector} <span className="text-muted">{"{…}"}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <SpecTuple spec={r.spec} />
                  {r.origin === "user agent" && (
                    <span className="rounded bg-white/10 px-1 text-[8px] uppercase text-muted">UA</span>
                  )}
                  {confirmed && <span className="text-[10px] text-emerald-300">✓</span>}
                </span>
              </div>
              {isActive && walk && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-1.5 space-y-0.5 border-t border-line pt-1.5 text-[10px] text-muted"
                >
                  <div>
                    key selector: <span className="accent-text">rightmost compound</span> — walking up from{" "}
                    {elLabel(DOM.find((e) => e.id === walk.candidateId)!)}
                  </div>
                  {walk.hops.map((h, i) => (
                    <motion.div
                      key={h.el}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.4 + i * 0.55 }}
                      className={h.ok ? "text-emerald-300" : "text-red-300"}
                    >
                      hop {i + 1}: {h.label}
                    </motion.div>
                  ))}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.5 + walk.hops.length * 0.55 }}
                    className={`inline-block rounded px-1.5 py-0.5 font-bold ${
                      walk.result === "match"
                        ? "bg-emerald-400/20 text-emerald-300"
                        : "bg-red-400/15 text-red-300"
                    }`}
                  >
                    {walk.result === "match" ? "MATCH ✓" : "NO MATCH ✗"}
                  </motion.div>
                </motion.div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function Scoreboard({ frame }: { frame: CssFrame }) {
  const sb = frame.scoreboard;
  if (!sb) {
    return (
      <div className="glass h-full overflow-y-auto p-3">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted">
          Specificity — (id, class, type)
        </div>
        <div className="space-y-1.5">
          {RULES.filter((r) => r.origin === "author").map((r, i) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.15 }}
              className="flex items-center justify-between rounded-md border border-line bg-white/2 p-2 font-mono text-[11px]"
            >
              <span>{r.selector}</span>
              <span className="flex items-center gap-2">
                <SpecTuple spec={r.spec} />
                <span className="text-[9px] text-muted">
                  {r.spec[0] > 0 ? "1 id" : r.spec[1] > 0 ? `${r.spec[1]} class` : ""}
                  {r.spec[2] > 0 ? ` ${r.spec[2]} type` : ""}
                </span>
              </span>
            </motion.div>
          ))}
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-muted">
          Compared like version numbers, left to right. No amount of classes ever beats one id.
        </p>
      </div>
    );
  }
  return (
    <div className="glass h-full overflow-y-auto p-3">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted">
        ⚔ Scoreboard — <span className="accent-text">{sb.prop}</span> on a#home
      </div>
      <div className="mb-3 font-mono text-[9px] text-muted">{sb.stage}</div>
      <div className="space-y-2">
        {sb.rows.map((row) => {
          const rule = RULES.find((r) => r.id === row.ruleId)!;
          return (
            <motion.div
              key={row.ruleId + row.value}
              layout
              animate={{
                opacity: row.alive ? 1 : 0.35,
                scale: row.winner ? 1.03 : 1,
                borderColor: row.winner ? "var(--accent)" : "rgba(255,255,255,0.1)",
              }}
              className="rounded-lg border p-2.5 font-mono text-[11px]"
              style={{
                background: row.winner
                  ? "color-mix(in srgb, var(--accent) 12%, transparent)"
                  : "rgba(255,255,255,0.02)",
                boxShadow: row.winner ? "0 0 20px -4px var(--accent)" : undefined,
              }}
            >
              <div className="flex items-center justify-between">
                <span className={row.winner ? "accent-text font-bold" : ""}>
                  {rule.selector}
                  {rule.origin === "user agent" && (
                    <span className="ml-1.5 rounded bg-white/10 px-1 text-[8px] uppercase text-muted">UA</span>
                  )}
                </span>
                <SpecTuple spec={rule.spec} dim={!row.alive} />
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-muted">
                  {sb.prop}:{" "}
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full border border-white/20"
                    style={{ background: row.value.startsWith("#") ? row.value : "#3b82f6" }}
                  />
                  <span className={row.alive ? "text-foreground" : "line-through"}>{row.value}</span>
                </span>
                {row.winner && (
                  <motion.span
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ delay: 0.5, type: "spring", stiffness: 300 }}
                    className="accent-text text-[10px] font-bold"
                  >
                    🏆 WINNER
                  </motion.span>
                )}
                {!row.alive && row.reason && (
                  <span className="text-[9px] text-red-300">{row.reason}</span>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function InheritPanel({ frame }: { frame: CssFrame }) {
  const blocked = frame.flow?.blocked;
  return (
    <div className="glass h-full overflow-y-auto p-3">
      <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted">
        Inheritance
      </div>
      <div className="space-y-2 text-[11px] leading-relaxed">
        <div className="rounded-md border border-emerald-400/30 bg-emerald-400/5 p-2">
          <div className="mb-1 font-semibold text-emerald-300">Flow down the tree ↓</div>
          <div className="flex flex-wrap gap-1 font-mono text-[10px]">
            {["color", "font-family", "font-size", "line-height", "letter-spacing", "text-align", "visibility", "cursor"].map((p) => (
              <span key={p} className="rounded bg-emerald-400/10 px-1.5 py-0.5 text-emerald-200">{p}</span>
            ))}
          </div>
        </div>
        <div className={`rounded-md border p-2 transition-opacity ${blocked ? "border-red-400/40 bg-red-400/5" : "border-line opacity-50"}`}>
          <div className="mb-1 font-semibold text-red-300">Stay on their element ⊘</div>
          <div className="flex flex-wrap gap-1 font-mono text-[10px]">
            {["width", "height", "margin", "padding", "border", "background", "display", "position"].map((p) => (
              <span key={p} className="rounded bg-red-400/10 px-1.5 py-0.5 text-red-200">{p}</span>
            ))}
          </div>
        </div>
        <p className="text-muted">
          Rule of thumb: properties about <em>text</em> inherit; properties about{" "}
          <em>boxes</em> don&apos;t. The chips on the tree show body&apos;s values arriving at each
          descendant — each child inherits the parent&apos;s <em>computed</em> value.
        </p>
        {frame.focusEl === "p-intro" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-md border p-2 font-mono text-[10px]"
            style={{ borderColor: "var(--accent)" }}
          >
            <div className="accent-text mb-1 font-sans font-semibold">p.intro — color resolution</div>
            <div className="text-muted">inherited: <span className="line-through">#475569</span> (body)</div>
            <div>declared: <span className="accent-text">#e2e8f0</span> (.intro) ← wins</div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

function FunnelPanel({ frame }: { frame: CssFrame }) {
  const stage = frame.funnel ?? 0;
  const candidates = [
    { id: "ua", label: "a:any-link (UA)", value: "-webkit-link", color: "#3b82f6", diesAt: 1, reason: "origin: UA < author" },
    { id: "nava", label: "nav a (0,0,2)", value: "#a78bfa", color: "#a78bfa", diesAt: 2, reason: "specificity: (0,0,2) < (1,0,0)" },
    { id: "home", label: "#home (1,0,0)", value: "#f472b6", color: "#f472b6", diesAt: 99, reason: "" },
  ];
  const sieves = [
    { n: 1, label: "Origin & importance", sub: "UA < user < author" },
    { n: 2, label: "Specificity", sub: "(id, class, type)" },
    { n: 3, label: "Source order", sub: "later wins ties" },
  ];
  return (
    <div className="glass flex h-full flex-col overflow-y-auto p-3">
      <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted">
        The cascade — <span className="accent-text">color</span> on a#home
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 pb-2">
        {candidates.map((c) => {
          const dead = stage >= c.diesAt;
          return (
            <motion.div
              key={c.id}
              layout
              animate={{ opacity: dead ? 0.25 : 1, scale: dead ? 0.92 : 1 }}
              className="rounded-md border border-line px-2 py-1 font-mono text-[10px]"
              style={{ background: "rgba(255,255,255,0.03)" }}
            >
              <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: c.color }} />
              <span className={dead ? "line-through" : ""}>{c.label}</span>
              {dead && <span className="ml-1 text-red-300">✗</span>}
            </motion.div>
          );
        })}
      </div>

      <div className="mx-auto flex w-full max-w-[260px] flex-1 flex-col items-center">
        {sieves.map((s, i) => {
          const active = stage === s.n;
          const passed = stage > s.n;
          const width = 100 - i * 18;
          return (
            <div key={s.n} className="flex w-full flex-col items-center">
              <motion.div
                animate={{
                  borderColor: active
                    ? "var(--accent)"
                    : passed
                      ? "rgba(52,211,153,0.5)"
                      : "rgba(255,255,255,0.12)",
                  boxShadow: active ? "0 0 18px -4px var(--accent)" : "0 0 0 transparent",
                }}
                className="rounded-lg border-2 px-3 py-2 text-center"
                style={{ width: `${width}%`, background: "rgba(255,255,255,0.03)" }}
              >
                <div className={`text-[11px] font-semibold ${active ? "accent-text" : passed ? "text-emerald-300" : "text-muted"}`}>
                  {passed ? "✓ " : ""}Sieve {s.n}: {s.label}
                </div>
                <div className="font-mono text-[9px] text-muted">{s.sub}</div>
                {active && s.n === 1 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1 text-[9px] text-red-300">
                    eliminates UA blue
                  </motion.div>
                )}
                {active && s.n === 2 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1 text-[9px] text-red-300">
                    eliminates nav a
                  </motion.div>
                )}
              </motion.div>
              <motion.div
                animate={{ opacity: stage >= s.n ? 1 : 0.25 }}
                className="py-0.5 text-muted"
              >
                ▼
              </motion.div>
            </div>
          );
        })}
        <motion.div
          animate={{
            opacity: stage >= 3 ? 1 : 0.2,
            scale: stage >= 3 ? 1 : 0.9,
            boxShadow: stage >= 3 ? "0 0 24px -4px #f472b6" : "0 0 0 transparent",
          }}
          className="rounded-lg border-2 px-4 py-2 text-center font-mono text-[11px]"
          style={{ borderColor: "#f472b6" }}
        >
          <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#f472b6" }} />
          color: <span style={{ color: "#f472b6" }}>#f472b6</span>
          <div className="text-[9px] text-muted">→ computed style</div>
        </motion.div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Selected element detail overlay                                    */
/* ------------------------------------------------------------------ */

function ElementDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const el = DOM.find((e) => e.id === id)!;
  const matched = (MATCHED[id] ?? []).map((rid) => RULES.find((r) => r.id === rid)!);
  const computed = COMPUTED[id] ?? {};
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8 }}
      className="glass absolute bottom-3 left-3 z-20 max-h-[70%] w-[300px] overflow-y-auto p-3"
      style={{ boxShadow: "0 8px 40px -8px rgba(0,0,0,0.8), 0 0 20px -8px var(--accent)" }}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-xs accent-text">&lt;{elLabel(el)}&gt;</span>
        <button onClick={onClose} className="rounded px-1.5 text-xs text-muted hover:bg-white/10">✕</button>
      </div>
      <div className="mb-1 text-[9px] font-semibold uppercase tracking-widest text-muted">
        Matched rules
      </div>
      {matched.length === 0 && (
        <p className="mb-2 text-[10px] italic text-muted">no rules match — everything inherited or initial</p>
      )}
      <div className="mb-3 space-y-1">
        {matched.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded border border-line bg-white/3 px-1.5 py-1 font-mono text-[10px]">
            <span>
              {r.selector}
              {r.origin === "user agent" && <span className="ml-1 rounded bg-white/10 px-1 text-[8px] uppercase text-muted">UA</span>}
            </span>
            <SpecTuple spec={r.spec} />
          </div>
        ))}
      </div>
      <div className="mb-1 text-[9px] font-semibold uppercase tracking-widest text-muted">
        Computed style (excerpt)
      </div>
      <div className="space-y-0.5 font-mono text-[10px]">
        {Object.entries(computed).map(([prop, entry]) => (
          <div key={prop} className="flex items-baseline justify-between gap-2">
            <span className="text-sky-300">{prop}:</span>
            <span className="text-right">
              <span className="text-emerald-300">{entry.value}</span>
              <div className="text-[8px] text-muted">{entry.from}</div>
            </span>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Stage                                                              */
/* ------------------------------------------------------------------ */

export function CssStage({ frame }: { frame: CssFrame }) {
  const [selected, setSelected] = useState<string | null>(null);
  const isParse = frame.phase === "parse";

  return (
    <div className="relative flex h-full flex-col gap-3 overflow-y-auto p-3 md:flex-row md:p-4">
      {/* Left: stylesheet (parse) or DOM tree */}
      <div className="glass min-h-[180px] shrink-0 overflow-y-auto p-3 md:w-[44%]">
        {isParse ? (
          <>
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted">
              styles.css — raw text
            </div>
            <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-foreground/80">
              {AUTHOR_CSS}
            </pre>
          </>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">
                DOM tree
              </span>
              <span className="text-[9px] text-muted">click a node to inspect</span>
            </div>
            <DomNode
              el={DOM[0]}
              frame={frame}
              depth={0}
              selected={selected}
              onSelect={(id) => setSelected((s) => (s === id ? null : id))}
            />
            {(frame.phase === "spec" || frame.phase === "cascade") && frame.focusEl && (
              <p className="mt-3 text-[10px] text-muted">
                Featured element:{" "}
                <span className="accent-text font-mono">
                  {elLabel(DOM.find((e) => e.id === frame.focusEl)!)}
                </span>
              </p>
            )}
          </>
        )}
      </div>

      {/* Right: phase panel */}
      <div className="min-h-[260px] flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={frame.phase + (frame.scoreboard ? "-sb" : "")}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.25 }}
            className="h-full"
          >
            {frame.phase === "parse" && <ParsePanel frame={frame} />}
            {frame.phase === "match" && <RulesPanel frame={frame} />}
            {frame.phase === "spec" && <Scoreboard frame={frame} />}
            {frame.phase === "inherit" && <InheritPanel frame={frame} />}
            {frame.phase === "cascade" && <FunnelPanel frame={frame} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {selected && <ElementDetail id={selected} onClose={() => setSelected(null)} />}
      </AnimatePresence>
    </div>
  );
}
