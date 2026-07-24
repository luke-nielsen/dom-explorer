import { useRef, useState } from "react";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ================================================================== */
/* Demo 1 — layout thrash: batched vs interleaved reads/writes         */
/* ================================================================== */

const THRASH_N = 250;

function ThrashDemo() {
  const arenaRef = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<null | {
    interleaved: number;
    batched: number;
  }>(null);
  const [busy, setBusy] = useState(false);

  const run = () => {
    const arena = arenaRef.current;
    if (!arena || busy) return;
    setBusy(true);
    // Let React paint the "measuring…" state first.
    requestAnimationFrame(() => {
      const els = Array.from(arena.children) as HTMLElement[];

      // Interleaved: read → write → read → write … forces layout each turn
      els.forEach((el) => (el.style.paddingLeft = "0px"));
      const t0 = performance.now();
      for (const el of els) {
        const w = el.offsetWidth; // READ (forces layout if dirty)
        el.style.paddingLeft = `${(w % 7) + 1}px`; // WRITE (dirties layout)
      }
      void arena.offsetHeight; // settle
      const interleaved = performance.now() - t0;

      // Batched: all reads, then all writes — one layout total
      els.forEach((el) => (el.style.paddingLeft = "0px"));
      void arena.offsetHeight; // clean slate
      const t1 = performance.now();
      const widths = els.map((el) => el.offsetWidth); // all READS
      els.forEach(
        (el, i) => (el.style.paddingLeft = `${(widths[i] % 7) + 1}px`), // all WRITES
      );
      void arena.offsetHeight; // settle
      const batched = performance.now() - t1;

      setResult({ interleaved, batched });
      setBusy(false);
    });
  };

  const ratio =
    result && result.batched > 0
      ? (result.interleaved / result.batched).toFixed(1)
      : null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={run}
          disabled={busy}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-50"
          style={{ background: "var(--accent)" }}
        >
          {busy ? "Measuring…" : `Run benchmark (${THRASH_N} nodes)`}
        </button>
        {result && (
          <div className="flex flex-wrap gap-3 font-mono text-xs">
            <span className="text-red-300">
              interleaved: {result.interleaved.toFixed(1)}ms
            </span>
            <span className="accent-text">
              batched: {result.batched.toFixed(1)}ms
            </span>
            {ratio && (
              <span className="rounded bg-white/10 px-1.5 font-bold">
                {ratio}× faster
              </span>
            )}
          </div>
        )}
      </div>
      {/* real, laid-out nodes the benchmark reads/writes */}
      <div
        ref={arenaRef}
        aria-hidden
        className="mt-3 flex h-10 flex-wrap gap-px overflow-hidden rounded-lg border border-line bg-black/20 p-1 opacity-60"
      >
        {Array.from({ length: THRASH_N }, (_, i) => (
          <div
            key={i}
            className="h-1.5 rounded-sm bg-white/20"
            style={{ width: 6 + (i % 5) * 3 }}
          />
        ))}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted">
        Both versions do the same {THRASH_N} reads and {THRASH_N} writes on the
        real nodes above, timed with <code>performance.now()</code>. The
        interleaved loop forces a synchronous layout on almost every read
        because the previous write dirtied geometry; the batched version pays
        for layout once. Run it a few times — the ratio varies by machine but
        the gap never closes.
      </p>
    </div>
  );
}

/* ================================================================== */
/* Demo 2 — 5,000-row list: naive vs windowed                          */
/* ================================================================== */

const TOTAL_ROWS = 5000;
const ROW_H = 24;
const VIEW_H = 240;

const ROWS = Array.from({ length: TOTAL_ROWS }, (_, i) => ({
  id: i,
  label: `Row ${i + 1} — item #${(i * 7919) % 100000}`,
}));

function VirtualListDemo() {
  const [mode, setMode] = useState<"none" | "naive" | "windowed">("none");
  const [renderMs, setRenderMs] = useState<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const pending = useRef<number | null>(null);

  const start = (m: "naive" | "windowed") => {
    pending.current = performance.now();
    setRenderMs(null);
    setScrollTop(0);
    setMode(m);
  };

  // measure commit time of the last mode switch, via ref callback
  const measured = useRef<string | null>(null);
  const onListMounted = (el: HTMLDivElement | null) => {
    if (el && pending.current !== null && measured.current !== mode) {
      measured.current = mode;
      const t0 = pending.current;
      pending.current = null;
      // measure after layout of this commit
      requestAnimationFrame(() => {
        setRenderMs(performance.now() - t0);
      });
    }
  };

  const overscan = 5;
  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_H) - overscan);
  const visibleCount = Math.ceil(VIEW_H / ROW_H) + overscan * 2;
  const slice = ROWS.slice(startIdx, startIdx + visibleCount);
  const domRows = mode === "naive" ? TOTAL_ROWS : mode === "windowed" ? slice.length : 0;

  const rowEl = (r: (typeof ROWS)[number], style?: React.CSSProperties) => (
    <div
      key={r.id}
      style={{ height: ROW_H, ...style }}
      className="flex items-center gap-2 border-b border-white/5 px-2 font-mono text-[11px] text-foreground/80"
    >
      <span className="accent-text">▸</span> {r.label}
    </div>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => start("naive")}
          className="rounded-lg border border-red-400/50 px-3 py-1.5 text-xs text-red-300 hover:bg-red-400/10"
        >
          Render all {TOTAL_ROWS.toLocaleString()} rows
        </button>
        <button
          onClick={() => start("windowed")}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black"
          style={{ background: "var(--accent)" }}
        >
          Render windowed
        </button>
        {mode !== "none" && (
          <span className="ml-auto font-mono text-xs">
            <span className="text-muted">DOM rows: </span>
            <span className={mode === "naive" ? "text-red-300" : "accent-text"}>
              {domRows.toLocaleString()}
            </span>
            <span className="text-muted"> · render+commit: </span>
            <span className={mode === "naive" ? "text-red-300" : "accent-text"}>
              {renderMs === null ? "…" : `${renderMs.toFixed(0)}ms`}
            </span>
          </span>
        )}
      </div>

      {mode === "none" && (
        <div className="flex h-[240px] items-center justify-center rounded-lg border border-line bg-black/20 text-xs text-muted">
          Pick a rendering strategy — both use the same 5,000-item array.
        </div>
      )}

      {mode === "naive" && (
        <div
          ref={onListMounted}
          className="overflow-y-auto rounded-lg border border-line bg-black/20"
          style={{ height: VIEW_H }}
        >
          {ROWS.map((r) => rowEl(r))}
        </div>
      )}

      {mode === "windowed" && (
        <div
          ref={onListMounted}
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          className="overflow-y-auto rounded-lg border border-line bg-black/20"
          style={{ height: VIEW_H }}
        >
          {/* full-height spacer keeps the scrollbar honest */}
          <div style={{ height: TOTAL_ROWS * ROW_H, position: "relative" }}>
            <div
              style={{
                position: "absolute",
                top: startIdx * ROW_H,
                left: 0,
                right: 0,
              }}
            >
              {slice.map((r) => rowEl(r))}
            </div>
          </div>
        </div>
      )}

      <p className="mt-2 text-[11px] leading-snug text-muted">
        Same data, same look, same scrollbar. The windowed version renders only
        the visible slice (~{Math.ceil(VIEW_H / ROW_H) + 10} rows) inside a
        full-height spacer and re-slices on scroll. The timing readout is
        real: <code>performance.now()</code> from click to the frame after
        commit. Scroll both — then imagine each row was a complex component
        instead of one line.
      </p>
    </div>
  );
}

/* ================================================================== */
/* Lesson                                                              */
/* ================================================================== */

export const lesson: Lesson = {
  ...lessonMeta("optimization"),
  relatedModules: ["dom-mutations", "pipeline", "event-loop"],
  sections: [
    {
      kind: "text",
      heading: "Putting it all together",
      body: [
        "Every exhibit in this museum described a machine: parser, cascade, layout, paint, compositor, event loop, mutation costs. Optimization is simply *arranging your work to fit the machine*. Almost every technique in this lesson reduces to one of three moves: **do less work** (skip nodes, skip frames, skip renders), **do it at a better time** (defer, batch, debounce), or **do it on a better thread** (compositor, worker).",
        "One rule outranks all of them: **measure first**. The Performance panel, `performance.now()`, and the timing readouts in the demos below are the ground truth. Optimizing unmeasured code is how you trade readability for nothing — or for a regression.",
      ],
    },
    {
      kind: "text",
      heading: "The critical rendering path, revisited",
      body: [
        "First paint requires: HTML parsed enough to have a tree, CSSOM built (CSS is *render-blocking*), and layout + paint of the initial viewport. Classic `<script>` tags are worse than render-blocking — they're *parser*-blocking, because the script might `document.write` (the streaming-parser section of the HTML exhibit shows this stall).",
        "The fixes are attributes and hints. `defer` downloads in parallel and runs scripts in order after parsing — the right default for app code. `async` runs whenever the download finishes, order be damned — right for independent scripts like analytics. `type=\"module\"` defers by default. `<link rel=\"preload\">` tells the preload scanner about late-discovered critical resources (fonts, hero images, CSS referenced from JS); `rel=\"preconnect\"` warms up cross-origin connections.",
        "**Inlining critical CSS** attacks the render-blocking stylesheet: put the few kilobytes of above-the-fold rules in a `<style>` tag in the head, and load the full stylesheet non-blockingly. The page paints on the first network round trip instead of waiting for the CSS file. Pair with `font-display: swap` so text renders in a fallback font instead of staying invisible while webfonts load.",
      ],
    },
    {
      kind: "code",
      heading: "A tuned document head",
      language: "html",
      code: `<head>
  <!-- critical, above-the-fold rules inlined: paints on round trip #1 -->
  <style>/* ~4KB of critical CSS */</style>

  <!-- full stylesheet, loaded without blocking render -->
  <link rel="preload" href="/app.css" as="style"
        onload="this.rel='stylesheet'">

  <link rel="preconnect" href="https://api.example.com">
  <link rel="preload" href="/Inter.woff2" as="font" crossorigin>

  <script src="/app.js" defer></script>      <!-- ordered, after parse -->
  <script src="/analytics.js" async></script> <!-- whenever, independent -->
</head>`,
    },
    {
      kind: "text",
      heading: "Layout thrashing: the self-inflicted wound",
      body: [
        "From the DOM Mutations exhibit: writes are cheap because they only set dirty bits — the browser batches the real work into the next frame. But *reads* of geometry (`offsetWidth`, `getBoundingClientRect`, `getComputedStyle().height`) must return correct values **now**. If layout is dirty, the engine runs style + layout synchronously, mid-task: a **forced synchronous layout**.",
        "One forced layout is fine. The disaster is the loop that alternates: write (dirty), read (forced layout), write (dirty), read (forced layout)… — **layout thrashing**, paying for a full layout per iteration instead of one per frame.",
        "The fix is embarrassingly simple: *separate the phases*. Read everything into an array, then write everything. Same operations, same order within each phase, up to hundreds of times less layout work. Libraries like `fastdom` institutionalize this; `requestAnimationFrame` is a natural place to schedule the write phase.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: thrash vs batch",
      component: ThrashDemo,
      caption:
        "A real benchmark on 250 live DOM nodes: the interleaved loop reads offsetWidth right after each style write (forcing layout every iteration); the batched loop reads everything first. Timed with performance.now() on your machine, right now.",
    },
    {
      kind: "text",
      heading: "Skipping work wholesale: content-visibility",
      body: [
        "CSS `contain: layout paint style` promises the engine that a subtree is self-contained — its layout can't affect the outside — which lets invalidations stop at the boundary instead of climbing the tree.",
        "`content-visibility: auto` goes further: the browser **skips rendering work entirely** (style, layout, paint) for off-screen subtrees, and starts rendering them as they approach the viewport. Pair it with `contain-intrinsic-size` so the unrendered sections still occupy estimated space and the scrollbar doesn't jump. For long article-like pages, this one declaration can cut initial rendering cost dramatically — it is virtualization's declarative little sibling.",
      ],
    },
    {
      kind: "text",
      heading: "Virtualization: the 5,000-row problem",
      body: [
        "A 5,000-row list means 5,000+ DOM nodes: parse/build cost, style recalc cost, layout cost, memory for layout objects and paint records — for rows the user cannot see. The viewport fits ten.",
        "**Windowing** renders only the visible slice: an outer scroll container, an inner spacer sized `rowCount × rowHeight` to keep the scrollbar honest, and an absolutely-positioned strip of the ~20 rows overlapping the viewport, re-sliced on scroll. The DOM stays tiny and constant no matter how long the list grows. React libraries (react-window, TanStack Virtual) package this; the demo below hand-rolls it so you can see there's no magic.",
        "The trade-offs are real but manageable: variable row heights need measurement or estimation, in-page find (Ctrl+F) can't see unrendered rows, and scroll must re-render — which is why windowed rows should be cheap and why overscan (rendering a few extra rows beyond each edge) hides the seams during fast scrolls.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: naive vs windowed, timed",
      component: VirtualListDemo,
      caption:
        "Both buttons render the identical 5,000-item array. The naive version commits 5,000 DOM rows; the windowed one commits ~20 inside a spacer and re-slices on scroll (a real implementation, ~15 lines). Compare the measured render+commit times and the DOM row counts.",
    },
    {
      kind: "text",
      heading: "Taming event storms: debounce & throttle",
      body: [
        "Some events fire far faster than useful work can run: `scroll` and `pointermove` per frame, `resize` in bursts, `input` per keystroke. Handling each occurrence with expensive work (a network search, a full re-layout) multiplies waste.",
        "**Debounce** — run only after the storm goes quiet for N ms — fits *final-state* work: search-as-you-type, validating a field, persisting a draft. **Throttle** — run at most once per N ms during the storm — fits *continuous* work: updating a scroll-linked header, sending analytics pings. And for anything visual, the tightest throttle is the frame itself: coalesce into one `requestAnimationFrame` callback, since rendering can't happen more often than that anyway.",
      ],
    },
    {
      kind: "code",
      heading: "Debounce, throttle, rAF-coalesce",
      language: "js",
      code: `const debounce = (fn, ms) => {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
};
input.addEventListener("input", debounce(runSearch, 250));

const throttle = (fn, ms) => {
  let last = 0;
  return (...args) => {
    const now = performance.now();
    if (now - last >= ms) { last = now; fn(...args); }
  };
};
window.addEventListener("scroll", throttle(sendPing, 1000), { passive: true });

// visual work: coalesce to one update per frame
let scheduled = false;
window.addEventListener("scroll", () => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; updateHeader(); });
}, { passive: true });`,
      caption:
        "Note the { passive: true } — from the Event Propagation exhibit: it lets the compositor start scrolling without waiting for the listener.",
    },
    {
      kind: "text",
      heading: "React: paying for renders you don't need",
      body: [
        "From the DOM Mutations exhibit: React's commit phase is efficient, but the *render* phase — re-running component functions and diffing — is proportional to how many components re-render. By default, a re-render cascades to all children, changed or not.",
        "`React.memo(Component)` skips re-rendering a child when its props are shallow-equal. It only helps if props are actually stable — which is where `useMemo` (cache a computed value) and `useCallback` (cache a function identity) come in: an inline `onClick={() => …}` is a new object every render and defeats memo on its own. `useMemo` also stands alone for genuinely expensive computations — sorting or filtering large arrays per keystroke.",
        "The honest caveats: memoization has its own cost (comparison + cached values in memory), most components are too cheap to be worth it, and one accidentally-unstable prop silently disables the whole memo. Profile with React DevTools' Profiler, memoize the hot spots it reveals — typically list rows and subtree roots — and note that the React Compiler is increasingly automating exactly this. In this museum's exhibits, the step frames you're watching are memoized per scenario for the same reason.",
      ],
    },
    {
      kind: "text",
      heading: "When NOT to optimize",
      body: [
        "Every technique here has a cost: indirection (virtualization), staleness risk (memoization), latency (debounce), complexity (all of them). Applied without a measured bottleneck, they are pure downside. A 40-row table does not need windowing. A component rendering in 0.2ms does not need memo. A page with 30KB of CSS does not need critical-CSS surgery.",
        "The professional loop is: **measure** (Performance panel, Profiler, Core Web Vitals in the field) → find the *one* biggest cost → apply the *matching* technique → **measure again** → keep it only if the numbers moved. The demos in this lesson were built that way on purpose — every claim came with a live readout. Hold your own optimizations to the same standard.",
        "And remember the machine sets ceilings: no amount of JS micro-tuning saves a page that forces layout in a scroll handler, and no memoization fixes shipping 2MB of blocking script. Architecture-level wins — fewer nodes, better timing, the right thread — dwarf micro-optimizations. That's why this lesson is the capstone and not the introduction.",
      ],
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt:
            "Inside a loop, your code sets el.style.height and then reads el.offsetTop for the next element. Why is this slow?",
          options: [
            "offsetTop is a slow property even on clean layout",
            "Each read after a write forces a synchronous layout of the dirty tree — layout runs per iteration instead of once per frame",
            "Style writes inside loops bypass the browser's CSS cache",
            "It isn't — the browser batches everything automatically",
          ],
          answer: 1,
          explanation:
            "Writes only set dirty bits (cheap), but geometry reads must be answered with current values — so each read triggers a forced synchronous layout while the tree is dirty. Batch all reads before all writes and layout runs once. The thrash benchmark demonstrates the multiplier live.",
        },
        {
          prompt: "Which script loading strategy preserves execution order without blocking the parser?",
          options: [
            "<script async>",
            "<script> at the top of <head>",
            "<script defer>",
            "Inline scripts after every component",
          ],
          answer: 2,
          explanation:
            "defer downloads in parallel, never blocks parsing, and executes scripts in document order after the DOM is built — the right default for app code with dependencies. async trades away ordering; a bare head script blocks parsing entirely.",
        },
        {
          prompt:
            "In a windowed list of 5,000 rows, what keeps the scrollbar proportions correct while only ~20 rows exist in the DOM?",
          options: [
            "The browser estimates scroll height from the first rows",
            "A full-height spacer element (rowCount × rowHeight) inside the scroll container, with the visible slice positioned inside it",
            "overflow: hidden on the container",
            "content-visibility: auto on each row",
          ],
          answer: 1,
          explanation:
            "The spacer gives the scroll container its true scrollHeight, so the scrollbar behaves as if all rows were present; the rendered slice is absolutely positioned at startIndex × rowHeight. That's the entire trick — the demo implements it in a few lines.",
        },
        {
          prompt:
            "Search-as-you-type fires an API request per keystroke. Best first fix?",
          options: [
            "Throttle the input handler to once per second",
            "Debounce it — send the request only after the user pauses typing",
            "Wrap the input in React.memo",
            "Move the handler to the capture phase",
          ],
          answer: 1,
          explanation:
            "You only care about the final state of a typing burst, which is debounce's exact use case — quiet period, then one request. Throttling would still fire mid-burst requests; memo and capture phase are unrelated to event frequency.",
        },
        {
          prompt: "React.memo on a child does nothing because the parent passes onClick={() => save()}. Why?",
          options: [
            "memo doesn't work on components with event handlers",
            "Arrow functions can't be compared at all",
            "The inline arrow is a new function object every render, so shallow prop comparison always fails — useCallback gives it a stable identity",
            "save() mutates state, which invalidates the memo cache",
          ],
          answer: 2,
          explanation:
            "memo compares props by Object.is; a fresh closure each render is never equal to the last one, so the child re-renders anyway. Stabilize the reference with useCallback (or hoist the handler) and the memo starts paying off. One unstable prop is all it takes to disable it.",
        },
      ],
    },
  ],
};
