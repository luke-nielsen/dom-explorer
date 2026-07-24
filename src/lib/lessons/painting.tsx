import { useState } from "react";
import { motion } from "framer-motion";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ------------------------------------------------------------------ */
/* Demo 1: paint-cost meter over a grid of cards                       */
/* ------------------------------------------------------------------ */

interface Effect {
  id: string;
  label: string;
  css: string;
  multiplier: number;
}

const EFFECTS: Effect[] = [
  { id: "radius", label: "border-radius", css: "border-radius: 14px", multiplier: 1.15 },
  { id: "gradient", label: "gradient bg", css: "background: linear-gradient(…)", multiplier: 1.35 },
  { id: "shadow", label: "box-shadow", css: "box-shadow: 0 12px 32px …", multiplier: 2.3 },
  { id: "blur", label: "filter: blur", css: "filter: blur(2px)", multiplier: 3.6 },
];

function PaintCostDemo() {
  const [on, setOn] = useState<Record<string, boolean>>({ radius: true, gradient: false, shadow: false, blur: false });
  const toggle = (id: string) => setOn((s) => ({ ...s, [id]: !s[id] }));

  const active = EFFECTS.filter((e) => on[e.id]);
  const costPerCard = active.reduce((acc, e) => acc * e.multiplier, 1);
  const total = costPerCard * 6;
  const pct = Math.min(100, (total / 40) * 100);

  const cardStyle: React.CSSProperties = {
    borderRadius: on.radius ? 14 : 3,
    background: on.gradient ? "linear-gradient(135deg, rgba(251,146,60,0.35), rgba(167,139,250,0.35))" : "rgba(255,255,255,0.06)",
    boxShadow: on.shadow ? "0 12px 32px rgba(251,146,60,0.35)" : "none",
    filter: on.blur ? "blur(1.2px)" : "none",
    border: "1px solid rgba(255,255,255,0.12)",
  };

  return (
    <div>
      <p className="mb-3 text-sm text-muted">
        Toggle paint effects on six cards and watch the *simulated* raster-cost meter. The multipliers are illustrative;
        the ordering (blur &gt; shadow &gt; gradient &gt; radius) mirrors real Skia costs.
      </p>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {EFFECTS.map((e) => (
          <button
            key={e.id}
            onClick={() => toggle(e.id)}
            className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${
              on[e.id] ? "border-transparent font-semibold text-black" : "border-line text-muted hover:text-foreground"
            }`}
            style={on[e.id] ? { background: "var(--accent)" } : undefined}
          >
            {e.label} ×{e.multiplier}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <motion.div key={i} layout className="flex h-20 items-center justify-center text-xs text-muted" style={cardStyle}>
            card {i + 1}
          </motion.div>
        ))}
      </div>
      <div className="mt-4">
        <div className="mb-1 flex justify-between font-mono text-xs">
          <span className="text-muted">simulated paint cost (6 cards)</span>
          <span style={{ color: pct > 70 ? "#f87171" : pct > 40 ? "#fbbf24" : "#34d399" }}>
            {total.toFixed(1)} units {pct >= 100 && "— over budget!"}
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-white/5">
          <motion.div
            animate={{ width: `${pct}%`, background: pct > 70 ? "#f87171" : pct > 40 ? "#fbbf24" : "#34d399" }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
            className="h-full rounded-full"
          />
        </div>
        <p className="mt-2 text-xs text-muted">
          per card: {costPerCard.toFixed(2)} units ({active.length ? active.map((e) => e.css).join(" · ") : "flat rect — the cheapest possible paint"})
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 2 (experiment): real raster benchmark on a canvas              */
/* ------------------------------------------------------------------ */

const RECTS = 400;

function RasterBench() {
  const [result, setResult] = useState<{ flat: number; fancy: number } | null>(null);
  const [running, setRunning] = useState(false);

  const run = () => {
    if (running) return;
    setRunning(true);
    requestAnimationFrame(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 600;
      canvas.height = 400;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setRunning(false);
        return;
      }

      // Warm-up so both passes hit a compiled path.
      for (let i = 0; i < 50; i++) {
        ctx.fillStyle = "#333";
        ctx.fillRect((i * 13) % 560, (i * 29) % 360, 40, 30);
      }

      // Pass 1: flat rects — the cheapest raster op.
      const t0 = performance.now();
      for (let i = 0; i < RECTS; i++) {
        ctx.fillStyle = i % 2 ? "#fb923c" : "#a78bfa";
        ctx.fillRect((i * 17) % 560, (i * 31) % 360, 42, 30);
      }
      const flat = performance.now() - t0;

      // Pass 2: shadowed, rounded, blurred rects — many more pixels touched per shape.
      const t1 = performance.now();
      for (let i = 0; i < RECTS; i++) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.5)";
        ctx.shadowBlur = 16;
        ctx.filter = "blur(1px)";
        ctx.fillStyle = i % 2 ? "#fb923c" : "#a78bfa";
        ctx.beginPath();
        ctx.roundRect((i * 17) % 560, (i * 31) % 360, 42, 30, 8);
        ctx.fill();
        ctx.restore();
      }
      const fancy = performance.now() - t1;

      setResult({ flat, fancy });
      setRunning(false);
    });
  };

  const max = result ? Math.max(result.flat, result.fancy, 0.01) : 1;
  return (
    <div>
      <p className="mb-3 text-sm text-muted">
        This draws {RECTS} rectangles into an offscreen canvas twice — once flat, once with shadow + blur + rounded
        corners — timing each pass with <code className="font-mono text-foreground">performance.now()</code>. It&apos;s the
        same class of work Skia does when rasterizing your CSS.
      </p>
      <button
        onClick={run}
        disabled={running}
        className="rounded-lg px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
        style={{ background: "var(--accent)" }}
      >
        {running ? "Rasterizing…" : "Run raster benchmark"}
      </button>
      {result && (
        <div className="mt-4 space-y-3">
          {[
            { label: "flat fills", ms: result.flat, color: "#34d399" },
            { label: "shadow + blur + rounded", ms: result.fancy, color: "#f87171" },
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
            Decorated shapes cost {(result.fancy / Math.max(result.flat, 0.01)).toFixed(1)}× the flat ones here. A
            shadow&apos;s blur reads and writes pixels far outside the shape, and `filter` adds a whole extra image pass.
            Now imagine paying this on 60 frames per second of a shadow-animating hover effect.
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
  ...lessonMeta("painting"),
  relatedModules: ["paint", "compositor"],
  sections: [
    {
      kind: "text",
      heading: "Paint is two jobs, not one",
      body: [
        "When engineers say *paint*, browsers hear two distinct jobs. First, **recording**: walking the layout tree in stacking order and emitting a display list — compact commands like `drawRect`, `drawText`, `drawImage`. Recording is cheap and happens on the main thread. Second, **rasterization**: replaying those commands to produce actual pixels, tile by tile, on worker threads (or the GPU).",
        "This split is why 'paint cost' can be confusing: a *paint invalidation* on the main thread might be fast while the resulting *raster* work is slow, or vice versa. DevTools' green Paint blocks cover recording; raster shows up on separate raster threads in the Performance panel.",
        "The Paint exhibit animates this whole assembly line — layers, display list, tiles, GPU upload. This lesson is about the *economics*: what makes it expensive and which tools keep it cheap.",
      ],
    },
    {
      kind: "text",
      heading: "The two axes of paint cost: area × complexity",
      body: [
        "Paint cost is roughly **pixels touched × cost per pixel**. Area comes first: repainting a 40×40 icon is trivial; repainting a full-viewport hero is six figures of pixels. When something changes, the browser repaints the *damaged region* — the union of old and new positions — not the whole page. Small, contained damage is the goal.",
        "Complexity is the per-pixel multiplier. Flat color fills are nearly free. Gradients cost a bit more. **`box-shadow` with a large blur is a monster**: a Gaussian blur reads a neighborhood of pixels for every output pixel, over an area *larger than the element itself*. **`filter: blur()`** is similar but applies to the element's entire rendered output. Border-radius adds anti-aliased clipping. Text is moderately expensive but heavily cached.",
        "Multiply the axes and you get the classic disasters: an animated shadow on a full-width card (huge area × expensive effect × 60fps), or `filter` on a scrolling list's every row.",
      ],
    },
    {
      kind: "demo",
      heading: "Paint-cost playground",
      component: PaintCostDemo,
      caption: "The meter is a simulation — honest label! — but the relative multipliers track real raster behavior. For ground truth, measure with the benchmark below.",
    },
    {
      kind: "text",
      heading: "Seeing your repaints: DevTools paint flashing",
      body: [
        "Stop guessing what repaints: **DevTools → ⋮ → More tools → Rendering → Paint flashing**. Every repainted region flashes green as you interact with the page. A well-behaved hover effect flashes a tiny rectangle; a badly-behaved one strobes the entire viewport.",
        "Common surprises paint flashing reveals: a CSS custom property changed on `:root` repainting everything that references it; a `top`-based sticky header repainting on every scroll tick; hover styles on a parent repainting all children; canvas or video elements repainting when you only expected UI chrome to change.",
        "Pair it with **Layer borders** in the same panel (orange outlines show composited layers, and tiles appear as a grid) — together they answer 'what repainted, and inside which layer?' in seconds.",
      ],
    },
    {
      kind: "text",
      heading: "Layers: the escape hatch, and the trap",
      body: [
        "Promoting an element to its own **compositor layer** exempts it from repainting its surroundings: it gets a private texture, and moving/fading it becomes compositor work. That's the fast-animation trick from the rendering lesson. But every layer holds a bitmap: **width × height × 4 bytes**, per layer, usually twice (double buffering). A full-screen layer on a 3× phone display is ~50MB.",
        "**Layer explosion** is the failure mode: promote every card in a 200-item list and you've allocated gigabytes of texture memory, slowed the commit (more layers to manage), and possibly made things *slower* than repainting would have been. Mobile GPUs run out first — the page doesn't crash politely, it janks, evicts tiles, or gets killed.",
        "Rules of thumb: promote the few things that actually animate or scroll independently; let everything else share the document layer; and *check* with Layer borders or the Layers panel rather than sprinkling `translateZ(0)` like salt.",
      ],
    },
    {
      kind: "code",
      heading: "will-change: a contract, not a vitamin",
      language: "css",
      code: `/* ✅ scoped: promoted only while it might animate */
.menu          { transition: transform 200ms; }
.menu:hover,
.menu:focus-within { will-change: transform; }

/* ✅ or add/remove it from JS around an animation */
el.style.willChange = "transform";
el.animate(…).finished.then(() => (el.style.willChange = "auto"));

/* ❌ the anti-pattern: a permanent, page-wide memory tax */
* { will-change: transform; }   /* never do this */`,
      caption:
        "will-change tells the engine 'pre-optimize this' — usually meaning 'allocate a layer now.' Left on permanently, it's pure memory cost with zero benefit.",
    },
    {
      kind: "text",
      heading: "Fencing paint in: contain and content-visibility",
      body: [
        "`contain: paint` promises the browser that *nothing inside this element paints outside its bounds*. That lets the engine clip descendants' effects, skip painting the subtree entirely when the box is offscreen, and (bonus) it creates a stacking context and becomes a containing block for absolute descendants. It's the paint-side sibling of `contain: layout`.",
        "`content-visibility: auto` goes further: offscreen subtrees skip style, layout *and* paint until they approach the viewport, with `contain-intrinsic-size` reserving estimated space so the scrollbar doesn't jump. For long feeds and docs this routinely cuts initial rendering work by an order of magnitude.",
        "These are *containment* tools: they don't make paint cheaper, they make sure you only pay for paint that's actually visible. Combine with the area×complexity model — contain the expensive things, and keep the expensive things small.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: raster cost, measured for real",
      component: RasterBench,
      caption:
        "Canvas 2D uses the same rasterizer family (Skia in Chromium) as CSS painting, so the relative costs transfer: blur and shadows dominate, flat fills are near-free.",
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt: "Why is a large box-shadow blur so much more expensive than a flat background fill?",
          options: [
            "Shadows require a second network request for the shadow image",
            "Blur reads a neighborhood of pixels per output pixel, over an area bigger than the element",
            "Shadows force the element onto its own GPU layer",
            "box-shadow invalidates layout for all siblings",
          ],
          answer: 1,
          explanation:
            "A Gaussian blur is a convolution: every output pixel samples many input pixels, and the shadow extends beyond the box by the blur radius. Cost scales with blurred area × kernel size. No layout is involved, and shadows don't inherently create layers.",
        },
        {
          prompt: "You promote all 300 rows of a list with `will-change: transform`. What's the most likely outcome?",
          options: [
            "Scrolling becomes perfectly smooth with no downsides",
            "The rows stop repainting and CPU usage drops to zero",
            "Massive texture memory use and slower commits — likely worse jank, especially on mobile",
            "The browser ignores will-change beyond the first element",
          ],
          answer: 2,
          explanation:
            "Each promoted row allocates its own backing texture (w × h × 4 bytes). Hundreds of layers explode GPU memory and add per-layer management cost every frame — the classic layer-explosion trap. Promote only what animates independently.",
        },
        {
          prompt: "Paint flashing shows the whole viewport flashing green whenever you hover one small button. Best first hypothesis?",
          options: [
            "The GPU is failing and falling back to software",
            "The hover is changing something high in the tree (e.g. a :root custom property or ancestor style) whose repaint damage covers the page",
            "Paint flashing always highlights the whole viewport",
            "The button has border-radius, which repaints everything",
          ],
          answer: 1,
          explanation:
            "Repaint damage matches what actually changed. Page-wide flashing means something page-wide is invalidated — commonly a custom property on :root, a class toggled on body, or an ancestor background. Trace what the hover mutates.",
        },
        {
          prompt: "What does `content-visibility: auto` do for offscreen content?",
          options: [
            "Sets opacity to 0 until it scrolls into view",
            "Skips its style, layout and paint work until it nears the viewport",
            "Moves it onto the compositor thread",
            "Lazy-loads its images but renders everything else",
          ],
          answer: 1,
          explanation:
            "It's rendering containment: the subtree is simply not styled, laid out, or painted while far offscreen. contain-intrinsic-size keeps scroll geometry stable. It's about skipping work, not hiding pixels or changing threads.",
        },
      ],
    },
    {
      kind: "text",
      heading: "The painter's checklist",
      body: [
        "**1.** Think area × complexity. Shrink damaged regions; keep blurs, big shadows and filters off large or animated elements.",
        "**2.** Verify with paint flashing and layer borders before and after every 'optimization' — repaint behavior is full of surprises.",
        "**3.** Promote the few genuinely animated elements to layers; treat `will-change` as a scoped, temporary contract, and budget texture memory (w × h × 4).",
        "**4.** Fence expensive regions with `contain: paint`, and let long offscreen content skip the pipeline with `content-visibility: auto`.",
        "**5.** When paint cost matters, measure it — like the benchmark above, or a Performance recording with raster threads visible. Then walk through the *Paint* exhibit to see exactly where your milliseconds go, and the *Compositor* exhibit for what happens after.",
      ],
    },
  ],
};
