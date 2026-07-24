import { useRef, useState } from "react";
import { motion } from "framer-motion";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ------------------------------------------------------------------ */
/* Demo 1: clickable pipeline — pick a property, see which stages run */
/* ------------------------------------------------------------------ */

const STAGES = ["JavaScript", "Style", "Layout", "Paint", "Composite"] as const;
type Stage = (typeof STAGES)[number];

const PROPERTIES: { name: string; stages: Stage[]; note: string }[] = [
  { name: "transform", stages: ["JavaScript", "Style", "Composite"], note: "Compositor-only when the element has its own layer — geometry and pixels are untouched, only the texture's placement changes. The cheapest thing you can animate." },
  { name: "opacity", stages: ["JavaScript", "Style", "Composite"], note: "On its own layer, opacity is a draw-time alpha multiply — no repaint. Without a layer it falls back to repainting, so animated fades get promoted." },
  { name: "color", stages: ["JavaScript", "Style", "Paint", "Composite"], note: "Text color changes pixels but not geometry: layout is skipped, but the affected area repaints and its tiles re-rasterize." },
  { name: "background", stages: ["JavaScript", "Style", "Paint", "Composite"], note: "Same story as color: paint + composite. The repaint area is the element's box — big elements mean big raster bills." },
  { name: "box-shadow", stages: ["JavaScript", "Style", "Paint", "Composite"], note: "No layout, but one of the most expensive paints: large blurs touch many pixels well outside the box. Animating shadows is a classic paint hotspot." },
  { name: "width", stages: ["JavaScript", "Style", "Layout", "Paint", "Composite"], note: "Geometry changed → layout runs, and it can cascade: children, text wrapping, even siblings and ancestors re-flow. Then everything affected repaints." },
  { name: "top", stages: ["JavaScript", "Style", "Layout", "Paint", "Composite"], note: "Moving a positioned box is still layout work every frame. For motion, transform: translate() gives the same visual with the whole middle of the pipeline skipped." },
  { name: "font-size", stages: ["JavaScript", "Style", "Layout", "Paint", "Composite"], note: "Among the worst: text re-shapes, line boxes rebuild, heights change, ancestors may grow. Full pipeline, potentially over a large subtree." },
];

const STAGE_COLORS: Record<Stage, string> = {
  JavaScript: "#facc15",
  Style: "#a78bfa",
  Layout: "#34d399",
  Paint: "#fb923c",
  Composite: "#60a5fa",
};

function PipelineDemo() {
  const [picked, setPicked] = useState(0);
  const prop = PROPERTIES[picked];
  return (
    <div>
      <p className="mb-3 text-sm text-muted">
        Change a property with JavaScript — which pipeline stages must re-run before the next frame?
      </p>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {PROPERTIES.map((p, i) => (
          <button
            key={p.name}
            onClick={() => setPicked(i)}
            className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${
              i === picked ? "border-transparent font-semibold text-black" : "border-line text-muted hover:text-foreground"
            }`}
            style={i === picked ? { background: "var(--accent)" } : undefined}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {STAGES.map((s, i) => {
          const active = prop.stages.includes(s);
          return (
            <div key={s} className="flex items-center gap-1.5">
              <motion.div
                animate={{ opacity: active ? 1 : 0.25, scale: active ? 1 : 0.94 }}
                className="rounded-lg border px-3 py-2 text-center text-xs font-semibold"
                style={{
                  borderColor: STAGE_COLORS[s],
                  color: STAGE_COLORS[s],
                  background: active ? `${STAGE_COLORS[s]}1a` : "transparent",
                  boxShadow: active ? `0 0 14px -6px ${STAGE_COLORS[s]}` : undefined,
                }}
              >
                {s}
                <span className="block font-mono text-[9px] font-normal">{active ? "re-runs" : "skipped"}</span>
              </motion.div>
              {i < STAGES.length - 1 && <span className="text-muted">→</span>}
            </div>
          );
        })}
      </div>
      <motion.p key={prop.name} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 text-sm leading-relaxed text-foreground/85">
        <span className="font-mono accent-text">{prop.name}</span>: {prop.note}
      </motion.p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 2 (experiment): layout thrashing benchmark                     */
/* ------------------------------------------------------------------ */

const THRASH_ITERATIONS = 150;

function ThrashLab() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<{ thrash: number; batched: number } | null>(null);
  const [running, setRunning] = useState(false);

  const run = () => {
    const host = hostRef.current;
    if (!host || running) return;
    setRunning(true);
    // Let React paint the "running" state before we block the thread.
    requestAnimationFrame(() => {
      const items = Array.from(host.children) as HTMLElement[];
      let sink = 0;

      // 1) Thrash: write, then read, in the same iteration → forced sync layout each time.
      const t0 = performance.now();
      for (let i = 0; i < THRASH_ITERATIONS; i++) {
        for (const el of items) el.style.width = i % 2 ? "92px" : "118px";
        sink += items[i % items.length].offsetHeight; // read after write: layout is forced NOW
      }
      const thrash = performance.now() - t0;

      // 2) Batched: all writes together, one read at the end → one layout.
      const t1 = performance.now();
      for (let i = 0; i < THRASH_ITERATIONS; i++) {
        for (const el of items) el.style.width = i % 2 ? "94px" : "116px";
      }
      sink += items[0].offsetHeight; // single forced layout
      const batched = performance.now() - t1;

      void sink;
      setResult({ thrash, batched });
      setRunning(false);
    });
  };

  const max = result ? Math.max(result.thrash, result.batched, 0.01) : 1;
  return (
    <div>
      <p className="mb-3 text-sm text-muted">
        Both versions set widths on 30 real elements {THRASH_ITERATIONS} times. The only difference: where the{" "}
        <code className="font-mono text-foreground">offsetHeight</code> read happens.
      </p>
      <button
        onClick={run}
        disabled={running}
        className="rounded-lg px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
        style={{ background: "var(--accent)" }}
      >
        {running ? "Measuring…" : "Run benchmark"}
      </button>
      {/* the guinea-pig DOM — real elements, visually tucked away */}
      <div ref={hostRef} className="mt-3 flex h-10 flex-wrap gap-px overflow-hidden opacity-30" aria-hidden>
        {Array.from({ length: 30 }, (_, i) => (
          <div key={i} className="h-2 rounded-sm bg-white/20" style={{ width: 100 }} />
        ))}
      </div>
      {result && (
        <div className="mt-4 space-y-3">
          {[
            { label: "read inside the loop (thrash)", ms: result.thrash, color: "#f87171" },
            { label: "batched: write all, read once", ms: result.batched, color: "#34d399" },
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
            {result.thrash > result.batched
              ? `Thrashing was ${(result.thrash / Math.max(result.batched, 0.01)).toFixed(1)}× slower — every read inside the loop forced a synchronous layout of dirty geometry.`
              : "Interesting — on this run the difference was small. Engines keep getting smarter about invalidation; try re-running, or a lower-powered device."}
            {" "}Numbers vary by machine and browser; the shape of the result is what matters.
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
  ...lessonMeta("rendering"),
  relatedModules: ["pipeline", "paint", "compositor"],
  sections: [
    {
      kind: "text",
      heading: "One pipeline to rule every frame",
      body: [
        "Everything a browser shows you comes out of one assembly line, the **critical rendering path**: parse HTML into the *DOM*, parse CSS into the *CSSOM*, combine them into a render tree of styled boxes, then run **Layout** (compute every box's geometry), **Paint** (record drawing commands and rasterize pixels), and **Composite** (assemble GPU layers into the final frame).",
        "The crucial mental model: this is not a one-time process. The full path runs for the first render, but afterwards the browser re-runs *only the stages your change invalidates* — and each stage is dramatically more expensive than the one after it. A change that only needs Composite costs microseconds; one that needs Layout can cost tens of milliseconds on a complex page.",
        "The pipeline also has a deadline. At 60Hz the browser wants to present a frame every **16.7ms** (and ~8.3ms on a 120Hz phone). JavaScript, style recalculation, layout, paint and compositing all share that budget. Rendering performance is simply the art of finishing inside it.",
      ],
    },
    {
      kind: "text",
      heading: "Render-blocking resources",
      body: [
        "Before any pixel appears, the path must assemble its inputs — and two resource types famously stall it. **CSS is render-blocking**: the browser won't paint anything until all applicable stylesheets are downloaded and parsed, because painting with half the styles would flash unstyled content (FOUC) and then re-do everything.",
        "**Synchronous scripts are parser-blocking**: a bare `<script src>` halts HTML parsing until it downloads and executes, because the script might `document.write` or read the DOM built so far. Worse, if a stylesheet is still loading, the script must *also* wait for it (it might read `getComputedStyle`) — so one slow CSS file can transitively stall your JS *and* your HTML parsing.",
        "The fixes are declarative: `defer` (execute after parsing, in order), `async` (execute whenever ready, for independent scripts), `media` attributes on stylesheets that don't apply (`media=\"print\"` doesn't block), and `rel=\"preload\"` to warm the cache without blocking. The browser's **preload scanner** also races ahead of the blocked parser to start fetches early — one reason resources declared in HTML beat resources discovered by JS.",
      ],
    },
    {
      kind: "code",
      heading: "A head that doesn't stall",
      language: "html",
      code: `<head>
  <!-- blocks render: needed for first paint, keep it small -->
  <link rel="stylesheet" href="critical.css" />

  <!-- doesn't block render: not applicable now -->
  <link rel="stylesheet" href="print.css" media="print" />

  <!-- parser keeps going; runs after DOM is built, in order -->
  <script src="app.js" defer></script>

  <!-- independent analytics: run whenever it arrives -->
  <script src="metrics.js" async></script>
</head>`,
      caption: "Every byte in a render-blocking stylesheet delays first paint for the whole page.",
    },
    {
      kind: "demo",
      heading: "Which stages does a property re-run?",
      component: PipelineDemo,
      caption:
        "Simplified from real engines (Blink can sometimes skip or shrink stages via caching), but the tiers are real: layout properties > paint properties > compositor properties.",
    },
    {
      kind: "text",
      heading: "What invalidates what",
      body: [
        "The demo above is the whole optimization game in miniature. Three tiers: **layout properties** (`width`, `height`, `top`, `left`, `margin`, `font-size`, `display`…) dirty geometry, so the browser re-runs Layout → Paint → Composite. **Paint properties** (`color`, `background`, `box-shadow`, `border-radius`, `outline`…) change pixels but not geometry: Paint → Composite. **Compositor properties** (`transform`, `opacity` — on their own layer) re-run only Composite.",
        "Invalidation is also about *scope*, not just stage. Changing `width` on a leaf `<span>` might re-layout a few boxes; changing it on a flex container re-negotiates all its items; changing `font-size` on `<html>` can re-flow the entire document. Blink caches layout results per-node and skips clean subtrees — your job is to keep changes from dirtying big ones.",
        "This is why the classic animation advice is one sentence long: *animate `transform` and `opacity`, promote the element to its own layer, and leave the rest of the pipeline asleep.* The Layout and Compositor exhibits let you watch both the expensive and the cheap paths run.",
      ],
    },
    {
      kind: "text",
      heading: "Reading the pipeline in DevTools",
      body: [
        "Open **DevTools → Performance**, record a few seconds of interaction, and the pipeline appears with consistent color-coding: yellow blocks are *JavaScript*, purple are *Style recalculation* and *Layout*, green are *Paint* and *Composite*. The **Main** track shows the flame chart; the **Frames** track shows each presented frame — red-striped frames missed their deadline.",
        "Two patterns to hunt: first, **long tasks** (flagged with red triangles) — any main-thread block over 50ms freezes interaction. Second, the dreaded **forced reflow** warning: a purple Layout block *inside* a yellow JS block, meaning your script read geometry while the page was dirty and forced layout synchronously — the exact thrashing pattern you can measure below.",
        "Also worth knowing: the **Rendering** panel (⋮ → More tools → Rendering) can flash repainted regions in green and show layer borders — instant visual answers to 'what did I just repaint?' — and `chrome://tracing` exposes the real event names (`ScheduleStyleRecalculation`, `UpdateLayoutTree`, `Layerize`, `Paint`, `Commit`).",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: measure layout thrashing",
      component: ThrashLab,
      caption:
        "The classic fix in real code: batch reads before writes, or use requestAnimationFrame to separate the phases (read at frame start, write after).",
    },
    {
      kind: "code",
      heading: "The pattern, in code",
      language: "js",
      code: `// ❌ Thrash: each iteration writes, then reads → forced layout × N
for (const el of items) {
  el.style.width = compute(el) + "px";      // write (dirties layout)
  total += el.offsetHeight;                 // read  (forces layout NOW)
}

// ✅ Batch: all reads first, then all writes → 1 layout
const heights = items.map((el) => el.offsetHeight);   // reads (clean)
items.forEach((el, i) => {
  el.style.width = compute2(heights[i]) + "px";       // writes
});                                                    // layout runs once, later`,
      caption:
        "Geometry readers that force layout include offsetWidth/Height, clientWidth, scrollTop, getBoundingClientRect(), and getComputedStyle() for layout-dependent values.",
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt: "You animate an element's `top` property with JS every frame. Which pipeline stages run per frame?",
          options: [
            "Composite only — position changes are compositor work",
            "Style → Layout → Paint → Composite",
            "Paint → Composite; geometry is unchanged",
            "Only JavaScript — the browser batches the rest",
          ],
          answer: 1,
          explanation:
            "`top` moves a positioned box, which is geometry — Layout must run, then the affected areas repaint and the frame recomposites. `transform: translateY()` achieves the same visual using only Composite.",
        },
        {
          prompt: "Why does a `<script>` (no defer/async) have to wait for a stylesheet that's still downloading?",
          options: [
            "Scripts and styles share one network queue",
            "The script might read computed styles, which would be wrong before the CSS applies",
            "The HTML parser can only block on one resource type at a time",
            "It doesn't — scripts always run immediately",
          ],
          answer: 1,
          explanation:
            "A synchronous script could call getComputedStyle() or measure layout. To guarantee correct answers, the browser stalls the script until pending CSSOM work is done — chaining CSS latency into JS latency into parser latency.",
        },
        {
          prompt: "In a Performance recording you see a purple Layout block *inside* a yellow JavaScript block. What does it mean?",
          options: [
            "Layout ran on a worker thread in parallel with JS",
            "The JS created new DOM nodes",
            "Your script forced a synchronous layout by reading geometry from a dirty page",
            "The browser is pre-computing layout for the next frame",
          ],
          answer: 2,
          explanation:
            "Layout normally runs after JS, once per frame. Inside a JS block, it means code wrote styles/DOM and then read something like offsetHeight, forcing the engine to lay out immediately — the forced-reflow (thrashing) pattern.",
        },
        {
          prompt: "Which change is typically the cheapest for the rendering pipeline?",
          options: [
            "box-shadow: 0 0 40px on hover",
            "width from 300px to 320px",
            "transform: scale(1.05) on an element with its own layer",
            "font-size from 14px to 15px on <body>",
          ],
          answer: 2,
          explanation:
            "Transform on a composited layer skips Layout and Paint entirely — the compositor just draws the existing texture with a new matrix. The shadow repaints a large blurred area; width and font-size both trigger layout, font-size potentially document-wide.",
        },
      ],
    },
    {
      kind: "text",
      heading: "Takeaways",
      body: [
        "**1.** The pipeline is Style → Layout → Paint → Composite, and each stage is roughly an order cheaper than the previous. Know which tier a property lives in before you animate it.",
        "**2.** First paint is gated by render-blocking CSS and parser-blocking JS. `defer`, `async`, `media`, and small critical CSS are the levers.",
        "**3.** Never interleave geometry reads and writes — batch reads, then write. One forced layout is fine; a hundred is a dropped-frame factory.",
        "**4.** Don't guess — record. The Performance panel shows exactly which stages ran, for how long, and why. Then go watch the same machinery run in slow motion: the *Render Tree & Pipeline*, *Paint*, and *Compositor* exhibits are your lab for this lesson.",
      ],
    },
  ],
};
