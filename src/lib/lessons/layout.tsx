import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ------------------------------------------------------------------ */
/* Demo 1: interactive box-model diagram                               */
/* ------------------------------------------------------------------ */

function BoxModelDemo() {
  const [margin, setMargin] = useState(16);
  const [border, setBorder] = useState(6);
  const [padding, setPadding] = useState(18);
  const [width, setWidth] = useState(160);
  const [borderBox, setBorderBox] = useState(false);

  const contentW = borderBox ? Math.max(0, width - 2 * border - 2 * padding) : width;
  const totalW = borderBox ? width : width + 2 * border + 2 * padding;

  const slider = (label: string, value: number, set: (n: number) => void, min: number, max: number, color: string) => (
    <label className="flex items-center gap-2 text-xs">
      <span className="w-16 font-mono" style={{ color }}>{label}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => set(Number(e.target.value))} className="flex-1 accent-[var(--accent)]" />
      <span className="w-10 text-right font-mono text-muted">{value}px</span>
    </label>
  );

  return (
    <div>
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        {slider("margin", margin, setMargin, 0, 40, "#fbbf24")}
        {slider("border", border, setBorder, 0, 20, "#f472b6")}
        {slider("padding", padding, setPadding, 0, 40, "#a78bfa")}
        {slider("width", width, setWidth, 60, 220, "#34d399")}
      </div>
      <button
        onClick={() => setBorderBox((b) => !b)}
        className="mb-4 rounded-lg border border-line px-3 py-1.5 font-mono text-xs hover:bg-white/5"
      >
        box-sizing: <span className="accent-text">{borderBox ? "border-box" : "content-box"}</span> (click to flip)
      </button>
      <div className="flex justify-center overflow-x-auto py-2">
        {/* margin */}
        <motion.div
          layout
          className="relative flex items-center justify-center"
          style={{ padding: margin, background: "rgba(251,191,36,0.13)", outline: "1px dashed rgba(251,191,36,0.6)" }}
        >
          <span className="absolute left-1 top-0.5 font-mono text-[9px] text-amber-300">margin {margin}</span>
          {/* border */}
          <motion.div layout className="relative" style={{ border: `${border}px solid rgba(244,114,182,0.65)` }}>
            {border > 6 && <span className="absolute -top-0.5 right-1 font-mono text-[9px] text-pink-300">border {border}</span>}
            {/* padding */}
            <motion.div
              layout
              className="relative flex items-center justify-center"
              style={{ padding, background: "rgba(167,139,250,0.16)" }}
            >
              {padding > 8 && <span className="absolute left-1 top-0.5 font-mono text-[9px] text-violet-300">padding {padding}</span>}
              {/* content */}
              <motion.div
                layout
                className="flex h-14 items-center justify-center rounded-sm font-mono text-[10px]"
                style={{ width: contentW, background: "rgba(52,211,153,0.22)", border: "1px solid rgba(52,211,153,0.7)", color: "#6ee7b7" }}
              >
                content {Math.round(contentW)}px
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
      <p className="mt-3 text-center font-mono text-xs text-muted">
        border-box size = <span className="accent-text">{Math.round(totalW)}px</span>
        {"  ·  "}with margins: {Math.round(totalW + 2 * margin)}px
        {"  ·  "}width:{width} means {borderBox ? "the border box" : "the content box only"}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 2: margin-collapse toggler with REAL measurement               */
/* ------------------------------------------------------------------ */

type CollapseMode = "normal" | "flex" | "divider";

function MarginCollapseLab() {
  const [mode, setMode] = useState<CollapseMode>("normal");
  const aRef = useRef<HTMLDivElement>(null);
  const bRef = useRef<HTMLDivElement>(null);
  const [gap, setGap] = useState<number | null>(null);

  useLayoutEffect(() => {
    const a = aRef.current;
    const b = bRef.current;
    if (!a || !b) return;
    // Real geometry, read from the live boxes.
    setGap(Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom));
  }, [mode]);

  const modes: { id: CollapseMode; label: string }[] = [
    { id: "normal", label: "block flow (collapse!)" },
    { id: "flex", label: "parent display:flex" },
    { id: "divider", label: "content between" },
  ];

  return (
    <div>
      <p className="mb-3 text-sm text-muted">
        Box A has <code className="font-mono text-foreground">margin-bottom: 30px</code>; box B has{" "}
        <code className="font-mono text-foreground">margin-top: 20px</code>. The gap below is measured live with{" "}
        <code className="font-mono text-foreground">getBoundingClientRect()</code> — no fakery.
      </p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {modes.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${
              mode === m.id ? "border-transparent font-semibold text-black" : "border-line text-muted hover:text-foreground"
            }`}
            style={mode === m.id ? { background: "var(--accent)" } : undefined}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div
        className="rounded-lg border border-line bg-white/[0.03] p-3"
        style={mode === "flex" ? { display: "flex", flexDirection: "column" } : undefined}
      >
        <div ref={aRef} className="rounded-md border border-emerald-400/60 bg-emerald-400/10 px-3 py-2 text-xs" style={{ marginBottom: 30 }}>
          A · margin-bottom: 30px
        </div>
        {mode === "divider" && <div className="h-px bg-white/20" aria-hidden />}
        <div ref={bRef} className="rounded-md border border-sky-400/60 bg-sky-400/10 px-3 py-2 text-xs" style={{ marginTop: 20 }}>
          B · margin-top: 20px
        </div>
      </div>
      <motion.p
        key={`${mode}-${gap}`}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-3 font-mono text-sm"
      >
        measured gap: <span className="accent-text">{gap ?? "…"}px</span>{" "}
        <span className="text-xs text-muted">
          {mode === "normal" && "→ max(30, 20) = 30. The two margins collapsed into one."}
          {mode === "flex" && "→ 30 + 20 = 50. Flex items' margins never collapse."}
          {mode === "divider" && "→ 30 + 1 + 20 = 51. Anything between the margins prevents collapse."}
        </span>
      </motion.p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 3 (experiment): forced layout cost — deep vs flat tree         */
/* ------------------------------------------------------------------ */

const NODES = 400;
const RELAYOUTS = 30;

function LayoutCostBench() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<{ deep: number; flat: number } | null>(null);
  const [running, setRunning] = useState(false);

  const run = () => {
    const host = hostRef.current;
    if (!host || running) return;
    setRunning(true);
    requestAnimationFrame(() => {
      const measure = (build: (root: HTMLElement) => void) => {
        host.innerHTML = "";
        const root = document.createElement("div");
        host.appendChild(root);
        build(root);
        void host.offsetHeight; // settle: first layout not counted
        const t0 = performance.now();
        for (let k = 0; k < RELAYOUTS; k++) {
          root.style.fontSize = k % 2 ? "11px" : "13px"; // dirties text metrics everywhere
          void host.offsetHeight; // force synchronous layout
        }
        return performance.now() - t0;
      };

      // Deep: 400 nested divs — the dirty bit propagates down a long chain.
      const deep = measure((root) => {
        let cur = root;
        for (let i = 0; i < NODES; i++) {
          const d = document.createElement("div");
          d.style.paddingLeft = "1px";
          d.textContent = "";
          cur.appendChild(d);
          cur = d;
        }
        cur.textContent = "leaf";
      });

      // Flat: 400 sibling divs under one parent.
      const flat = measure((root) => {
        for (let i = 0; i < NODES; i++) {
          const d = document.createElement("div");
          d.textContent = "row " + i;
          root.appendChild(d);
        }
      });

      host.innerHTML = "";
      setResult({ deep, flat });
      setRunning(false);
    });
  };

  const max = result ? Math.max(result.deep, result.flat, 0.01) : 1;
  return (
    <div>
      <p className="mb-3 text-sm text-muted">
        Builds {NODES} real elements two ways — one deeply nested chain vs one flat list — then changes{" "}
        <code className="font-mono text-foreground">font-size</code> on the root and forces layout {RELAYOUTS} times
        each, timed with <code className="font-mono text-foreground">performance.now()</code>.
      </p>
      <button
        onClick={run}
        disabled={running}
        className="rounded-lg px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
        style={{ background: "var(--accent)" }}
      >
        {running ? "Laying out…" : "Run layout benchmark"}
      </button>
      <div ref={hostRef} className="h-0 overflow-hidden" aria-hidden />
      {result && (
        <div className="mt-4 space-y-3">
          {[
            { label: `deep tree (${NODES} nested)`, ms: result.deep, color: "#f87171" },
            { label: `flat tree (${NODES} siblings)`, ms: result.flat, color: "#34d399" },
          ].map((r) => (
            <div key={r.label}>
              <div className="mb-1 flex justify-between font-mono text-xs">
                <span className="text-muted">{r.label}</span>
                <span style={{ color: r.color }}>{r.ms.toFixed(1)} ms</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-white/5">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(r.ms / max) * 100}%` }}
                  transition={{ type: "spring", stiffness: 120, damping: 20 }}
                  className="h-full rounded-full"
                  style={{ background: r.color }}
                />
              </div>
            </div>
          ))}
          <p className="text-sm text-foreground/85">
            Same node count, same style change — {result.deep > result.flat ? `the deep tree took ${(result.deep / Math.max(result.flat, 0.01)).toFixed(1)}× longer` : "surprisingly close this run (engines cache aggressively — try re-running)"}.
            Depth matters because sizes flow down and heights bubble back up through every level; each nested box is on
            the critical path. Results vary per machine — the shape is the lesson.
          </p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson                                                              */
/* ------------------------------------------------------------------ */

export const lesson: Lesson = {
  ...lessonMeta("layout"),
  relatedModules: ["layout", "pipeline"],
  sections: [
    {
      kind: "text",
      heading: "From styles to geometry",
      body: [
        "Layout (Blink still calls it *reflow* in places) is the pipeline stage that converts computed styles into exact geometry: every box gets an `{x, y, width, height}`. It's a recursive tree walk with a beautiful data flow: **available width flows down** from parent to child, and **used heights bubble back up** from child to parent.",
        "The atom of layout is the **CSS box**, and every box has four nested rectangles: *content*, wrapped in *padding*, wrapped in *border*, wrapped in *margin*. Nearly every 'why is this 20px off?' bug is a confusion about which of the four rectangles a property refers to.",
        "One number to internalize: `width` targets the **content box** by default (`box-sizing: content-box`), so padding and border make the element *bigger* than the width you wrote. `box-sizing: border-box` makes `width` mean the visible box — which is why almost every codebase starts with `* { box-sizing: border-box }`.",
      ],
    },
    {
      kind: "demo",
      heading: "The box model, hands on",
      component: BoxModelDemo,
      caption: "Flip box-sizing and watch which rectangle the width slider controls. Margins are outside the element — they position it, they're not part of it.",
    },
    {
      kind: "text",
      heading: "Formatting contexts: the rooms of layout",
      body: [
        "Boxes don't lay out in a vacuum — they lay out inside a **formatting context**, a region with one set of placement rules. A **block formatting context (BFC)** stacks boxes vertically; an **inline formatting context (IFC)** flows text and inline boxes into line boxes; flex and grid containers each establish their own formatting contexts with their own algorithms.",
        "New BFCs are created by things like `overflow` (other than visible), `display: flow-root`, floats, table cells, and containment. Why care? Because a BFC is a *fence*: floats don't escape it, and — crucially — **margins never collapse across a formatting-context boundary**. Many classic CSS tricks (clearfix, `overflow: hidden` to contain floats, `flow-root`) are just 'make a new BFC here.'",
        "This concept also explains flex/grid's side effects: a flex container's children become flex items in a flex formatting context — so block-flow behaviors like float and margin collapsing simply stop applying to them. It's not magic; they moved to a different room with different rules.",
      ],
    },
    {
      kind: "text",
      heading: "Margin collapsing, precisely",
      body: [
        "In block flow, **adjoining vertical margins collapse** into a single margin equal to the largest (for two positives; mixed signs add; two negatives take the most negative). Adjoining means *nothing between them*: no border, no padding, no inline content, no clearance.",
        "Three flavors bite in practice: **siblings** (the demo below); **parent/first-child** — a child's `margin-top` collapses *through* a parent with no top border/padding and shoves the parent down (the infamous 'why did my header move?' bug); and **empty blocks**, whose own top and bottom margins collapse together.",
        "The escape hatches all follow from the rule: add a border or padding (breaks adjacency), or make the parent a new formatting context (`display: flow-root`, `overflow: auto`, flex/grid) — margins can't collapse across the fence.",
      ],
    },
    {
      kind: "demo",
      heading: "Watch margins collapse — measured live",
      component: MarginCollapseLab,
      caption: "The gap is read from the real boxes with getBoundingClientRect(), so you're seeing your actual browser's layout engine at work.",
    },
    {
      kind: "text",
      heading: "Intrinsic vs extrinsic sizing",
      body: [
        "Every size in CSS is resolved from one of two directions. **Extrinsic** sizing imposes from outside: `width: 300px`, `width: 50%`, `stretch` — the parent dictates. **Intrinsic** sizing asks the content: `min-content` (the narrowest the content can get — the widest single word or image), `max-content` (lay it all on one line, never wrap), and `fit-content` (max-content, clamped by available space).",
        "Block flow is mostly extrinsic for widths (auto = fill) and intrinsic for heights (auto = wrap content). Flex and grid *mix* the directions — that's what makes them powerful and occasionally baffling: a flex item's default `flex-basis: auto` looks at the item's content size, then grow/shrink applies extrinsic pressure.",
        "Intrinsic sizes are also why layout can't always be one cheap pass: to know a `min-content` width the engine must measure content — sometimes laying out a subtree once to measure and again to finalize. Tables and deeply nested flex are the classic multi-pass offenders.",
      ],
    },
    {
      kind: "text",
      heading: "Flex vs grid: two mental models",
      body: [
        "**Flexbox is a one-dimensional negotiation.** Content comes first: items report their sizes, then the container distributes leftover space (grow) or deficit (shrink) along a single axis. Use it when the *content* should shape the layout: toolbars, tag rows, centering, anything list-like. The Layout exhibit's flex scenario animates the exact algorithm — bases → free space → grow/shrink → alignment.",
        "**Grid is a two-dimensional plan.** Structure comes first: you declare tracks (`80px 1fr 2fr`), the engine resolves them, and *then* items are placed into the resulting cells — including spans. Use it when the *layout* should shape the content: page shells, dashboards, image grids, anything where rows and columns must agree.",
        "The honest heuristic: if you're fighting flexbox with `width: 33.33%` hacks to fake columns, you wanted grid. If you're fighting grid to make items just flow and wrap naturally, you wanted flex. They compose — a grid area often contains a flex row.",
      ],
    },
    {
      kind: "text",
      heading: "The bugs everyone hits",
      body: [
        "**The un-shrinkable flex item.** By default flex items have `min-width: auto` — they refuse to shrink below their content's min-content width. One long unbreakable string (a URL, a `<pre>`) and your 'flexible' row overflows the viewport. Fix: `min-width: 0` (or `overflow: hidden`) on the item that should truncate.",
        "**Percentage heights that do nothing.** `height: 50%` needs a parent with a *definite* height; against `height: auto` it resolves to auto. Chains of `height: 100%` break at the first auto ancestor — grid/flex stretch or `100dvh` are usually what you actually wanted.",
        "**Absolute positioning against the wrong ancestor.** `top/left` measure from the nearest *positioned* ancestor, not the parent. No `position: relative` on the intended container means your tooltip is anchored to the page. And remember from the collapse section: a moved header is usually a margin collapsing through its parent.",
      ],
    },
    {
      kind: "code",
      heading: "The min-content overflow fix",
      language: "css",
      code: `/* A flex row where the text column should truncate: */
.row   { display: flex; gap: 8px; }
.title {
  flex: 1;
  min-width: 0;           /* ← the fix: allow shrinking below min-content */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* Same trap in grid: use minmax(0, 1fr) instead of bare 1fr */
.grid { display: grid; grid-template-columns: 200px minmax(0, 1fr); }`,
      caption: "min-width: auto is the flexbox default, not min-width: 0 — the single most-Googled flexbox bug.",
    },
    {
      kind: "demo",
      heading: "Experiment: what does a relayout cost?",
      component: LayoutCostBench,
      caption: "Forced synchronous layout (write style, read offsetHeight) is the measuring stick here — the same mechanism behind layout thrashing.",
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt: "Two stacked paragraphs: the first has margin-bottom: 24px, the second margin-top: 16px. The gap between them is:",
          options: ["40px", "24px", "16px", "0px — vertical margins are ignored between siblings"],
          answer: 1,
          explanation:
            "Adjoining vertical margins in the same block formatting context collapse to the larger of the two: max(24, 16) = 24px. They'd only add up (40px) inside a flex/grid container or with content/border between them.",
        },
        {
          prompt: "A flex item containing a very long URL overflows its container even though it has flex: 1. Why?",
          options: [
            "flex: 1 disables shrinking",
            "The default min-width: auto stops it shrinking below its content's min-content width",
            "URLs are replaced elements with fixed intrinsic width",
            "The container is missing flex-wrap: wrap",
          ],
          answer: 1,
          explanation:
            "Flex items default to min-width: auto, i.e. 'never smaller than my min-content size' — and an unbreakable URL has a huge min-content width. min-width: 0 (or overflow: hidden) on the item restores shrinkability.",
        },
        {
          prompt: "Which change forces the layout engine to do the most work?",
          options: [
            "Changing color on a paragraph",
            "Changing font-size on the <html> element",
            "Changing transform on a promoted card",
            "Changing background-image on a button",
          ],
          answer: 1,
          explanation:
            "Root font-size changes text metrics everywhere (and every rem-based length!), dirtying layout for essentially the whole document. color and background are paint-only; transform on a layer is compositor-only.",
        },
        {
          prompt: "grid-template-columns: 100px 1fr 3fr in a 500px container with no gaps. How wide is the 3fr track?",
          options: ["300px", "375px", "400px", "It depends on the content of the track"],
          answer: 0,
          explanation:
            "fr shares the leftover after fixed tracks: 500 − 100 = 400px across 4 fr units → 1fr = 100px, 3fr = 300px. (With content-based minimums or bare 1fr vs minmax(0,1fr) the story can get subtler — but with plain content this is the math.)",
        },
        {
          prompt: "Why does adding overflow: hidden to a parent stop its first child's margin-top from 'leaking' above it?",
          options: [
            "overflow: hidden clips the margin",
            "It creates a new block formatting context, and margins can't collapse across that boundary",
            "It converts the child's margin to padding",
            "It's a browser bug that became standardized",
          ],
          answer: 1,
          explanation:
            "overflow other than visible establishes a BFC. Parent-child margin collapsing requires the margins to be adjoining within the same block formatting context — the new BFC is a fence, so the margin stays inside. display: flow-root is the modern, side-effect-free way to do the same.",
        },
      ],
    },
    {
      kind: "text",
      heading: "Recap",
      body: [
        "**1.** Layout = styles → geometry, widths down, heights up. Depth and dirtied scope decide the bill — the benchmark above makes that visible.",
        "**2.** Four rectangles per box; border-box makes `width` mean what you think it means.",
        "**3.** Formatting contexts are rooms with rules; BFCs fence in floats and stop margin collapse. `display: flow-root` is the polite way to build a fence.",
        "**4.** Flex negotiates content along one axis; grid imposes tracks on two. min-width: auto, percentage heights, and unpositioned ancestors are the three traps to check first when layout misbehaves.",
        "**5.** For the full algorithms in motion — block flow, the flex free-space math, fr resolution, positioning schemes and stacking contexts — spend time in the *Layout Engine* exhibit; the *Render Tree & Pipeline* exhibit shows where layout sits in the larger machine.",
      ],
    },
  ],
};
