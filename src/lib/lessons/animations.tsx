import { useEffect, useRef, useState } from "react";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ================================================================== */
/* Demo 1 — left vs transform under main-thread load                   */
/* ================================================================== */

const RACE_CSS = `
@keyframes lessonAnimLeft {
  from { left: 0; }
  to   { left: calc(100% - 56px); }
}
@keyframes lessonAnimTransform {
  from { transform: translateX(0); }
  to   { transform: translateX(var(--race-distance, 240px)); }
}`;

function FpsRaceDemo() {
  const [running, setRunning] = useState(false);
  const [load, setLoad] = useState(0);
  const [fps, setFps] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  // rAF loop: measures real FPS and (optionally) burns main-thread time.
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    const tick = () => {
      frames++;
      const now = performance.now();
      if (now - last >= 500) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      // synthetic main-thread work: block for load*0.14 ms per frame
      const budget = loadRef.current * 0.14;
      if (budget > 0) {
        const t0 = performance.now();
        while (performance.now() - t0 < budget) {
          /* burn */
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  // keep --race-distance in sync with the track width
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const set = () =>
      el.style.setProperty("--race-distance", `${el.clientWidth - 56}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const anim = (name: string) =>
    running
      ? { animation: `${name} 1.6s linear infinite alternate` }
      : undefined;

  const fpsColor =
    fps >= 50 ? "#4ade80" : fps >= 30 ? "#fbbf24" : "#f87171";

  return (
    <div ref={trackRef}>
      <style>{RACE_CSS}</style>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <button
          onClick={() => {
            setRunning((r) => !r);
            setFps(0);
          }}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black"
          style={{ background: "var(--accent)" }}
        >
          {running ? "Stop" : "Start race"}
        </button>
        <label className="flex items-center gap-2 text-xs text-muted">
          Main-thread load
          <input
            type="range"
            min={0}
            max={100}
            value={load}
            onChange={(e) => setLoad(Number(e.target.value))}
            className="w-32 accent-[var(--accent)]"
          />
          <span className="w-14 font-mono">
            ~{(load * 0.14).toFixed(1)}ms/frame
          </span>
        </label>
        <span className="ml-auto font-mono text-sm font-bold" style={{ color: fpsColor }}>
          main thread: {running ? `${fps} fps` : "—"}
        </span>
      </div>

      <div className="space-y-2">
        <div className="relative h-12 overflow-hidden rounded-lg border border-line bg-black/20">
          <span className="absolute left-2 top-1 z-10 text-[10px] uppercase tracking-wider text-muted">
            animating <code className="text-red-300">left</code> — main thread each frame
          </span>
          <div
            className="absolute bottom-1 left-0 flex h-6 w-14 items-center justify-center rounded-md bg-red-400/80 font-mono text-[10px] font-bold text-black"
            style={anim("lessonAnimLeft")}
          >
            left
          </div>
        </div>
        <div className="relative h-12 overflow-hidden rounded-lg border border-line bg-black/20">
          <span className="absolute left-2 top-1 z-10 text-[10px] uppercase tracking-wider text-muted">
            animating <code className="accent-text">transform</code> — compositor thread
          </span>
          <div
            className="absolute bottom-1 left-0 flex h-6 w-14 items-center justify-center rounded-md font-mono text-[10px] font-bold text-black"
            style={{ background: "var(--accent)", ...anim("lessonAnimTransform") }}
          >
            transform
          </div>
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted">
        Drag the slider up while the race runs. The synthetic load blocks the
        main thread inside a rAF loop (real busy-wait, measured above). The{" "}
        <code>left</code> card needs style + layout + paint on the main thread
        every frame, so it stutters with the FPS number — while the{" "}
        <code>transform</code> card is animated by the compositor thread and
        keeps gliding. (Exact behavior varies slightly per browser; Chromium
        composites this transform animation.)
      </p>
    </div>
  );
}

/* ================================================================== */
/* Demo 2 — FLIP walkthrough                                           */
/* ================================================================== */

type FlipStage = 0 | 1 | 2 | 3 | 4;

function FlipDemo() {
  const [stage, setStage] = useState<FlipStage>(0);
  const [first, setFirst] = useState<DOMRect | null>(null);
  const [last, setLast] = useState<DOMRect | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const atEnd = stage >= 1; // layout position: start vs end
  const dx = first && last ? first.left - last.left : 0;
  const dy = first && last ? first.top - last.top : 0;

  const boxStyle: React.CSSProperties = {
    transform:
      stage === 2
        ? `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`
        : "translate(0px, 0px)",
    transition: stage === 3 ? "transform 500ms cubic-bezier(.2,.8,.2,1)" : "none",
  };

  const btnClass = (enabled: boolean) =>
    `rounded-lg border px-3 py-1.5 text-xs transition ${
      enabled
        ? "border-transparent font-semibold text-black"
        : "border-line text-muted/50"
    }`;
  const btnStyle = (enabled: boolean) =>
    enabled ? { background: "var(--accent)" } : undefined;

  const canFirst = stage === 0 && !first;
  const canLast = !!first && stage === 0;
  const canInvert = stage === 1 && !!last;
  const canPlay = stage === 2;

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <button
          onClick={() => {
            if (boxRef.current) setFirst(boxRef.current.getBoundingClientRect());
            setStage(0);
          }}
          disabled={!canFirst}
          title="getBoundingClientRect() before any change"
          className={btnClass(canFirst)}
          style={btnStyle(canFirst)}
        >
          1 · First: measure
        </button>
        <button
          onClick={() => {
            setStage(1);
            requestAnimationFrame(() => {
              if (boxRef.current) setLast(boxRef.current.getBoundingClientRect());
            });
          }}
          disabled={!canLast}
          title="apply the final layout instantly, measure again"
          className={btnClass(canLast)}
          style={btnStyle(canLast)}
        >
          2 · Last: move + measure
        </button>
        <button
          onClick={() => setStage(2)}
          disabled={!canInvert}
          title="transform it back to where it was — no transition"
          className={btnClass(canInvert)}
          style={btnStyle(canInvert)}
        >
          3 · Invert
        </button>
        <button
          onClick={() => {
            setStage(2);
            requestAnimationFrame(() =>
              requestAnimationFrame(() => setStage(3)),
            );
          }}
          disabled={!canPlay}
          title="enable the transition, drop the transform"
          className={btnClass(canPlay)}
          style={btnStyle(canPlay)}
        >
          4 · Play
        </button>
        <button
          onClick={() => {
            setStage(0);
            setFirst(null);
            setLast(null);
          }}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:bg-white/5"
        >
          Reset
        </button>
      </div>

      <div
        className={`flex h-28 rounded-lg border border-line bg-black/20 p-3 ${
          atEnd ? "items-end justify-end" : "items-start justify-start"
        }`}
      >
        <div
          ref={boxRef}
          className="flex h-14 w-20 items-center justify-center rounded-lg text-xs font-bold text-black"
          style={{ background: "var(--accent)", ...boxStyle }}
        >
          FLIP me
        </div>
      </div>

      <div className="mt-2 grid gap-2 font-mono text-[11px] sm:grid-cols-3">
        <div className="rounded-md border border-line p-2">
          <div className="text-[9px] uppercase tracking-wider text-muted">First rect</div>
          {first
            ? `x:${first.left.toFixed(0)} y:${first.top.toFixed(0)}`
            : "— not measured —"}
        </div>
        <div className="rounded-md border border-line p-2">
          <div className="text-[9px] uppercase tracking-wider text-muted">Last rect</div>
          {last ? `x:${last.left.toFixed(0)} y:${last.top.toFixed(0)}` : "— not measured —"}
        </div>
        <div className="rounded-md border border-line p-2">
          <div className="text-[9px] uppercase tracking-wider text-muted">Invert delta</div>
          {first && last
            ? `dx:${dx.toFixed(1)} dy:${dy.toFixed(1)}`
            : "— needs both rects —"}
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted">
        These are live <code>getBoundingClientRect()</code> measurements from
        the box above. Notice step 3: the element is <em>laid out</em> at the
        end position but <em>drawn</em> at the start, because the transform
        cancels out the layout change. Step 4 then animates pure{" "}
        <code>transform</code> — compositor-friendly — even though the effect
        looks like a layout animation.
      </p>
    </div>
  );
}

/* ================================================================== */
/* Lesson                                                              */
/* ================================================================== */

export const lesson: Lesson = {
  ...lessonMeta("animations"),
  relatedModules: ["compositor", "event-loop"],
  sections: [
    {
      kind: "text",
      heading: "Two lanes: main thread and compositor",
      body: [
        "Every animated frame has to come from somewhere. The expensive route runs on the **main thread**: JavaScript → style recalc → layout → paint → composite, every 16.7ms. The cheap route skips almost all of it: if the only things changing are **transform** and **opacity** on an element that has its own compositor layer, the **compositor thread** can produce each frame by re-combining already-rasterized textures on the GPU — no style, no layout, no paint.",
        "The compositor thread is separate from the main thread by design. That's why page scrolling stays smooth while JavaScript is busy, and it's why a composited animation keeps running even when the main thread is jammed — the *Compositor* exhibit shows this architecture in 3D.",
        "The practical rule falls straight out of the architecture: animate `transform` (translate, scale, rotate) and `opacity` whenever possible. Animate geometry (`width`, `height`, `top`, `left`, `margin`) and you conscript the main thread into doing layout — often for the whole document — sixty times a second.",
      ],
    },
    {
      kind: "text",
      heading: "What each property costs",
      body: [
        "Changing a property dirties some suffix of the pipeline. `color` or `background-color`: paint + composite (no layout). `width`, `left`, `font-size`: layout + paint + composite — the full bill. `transform`, `opacity`: composite only, *if* the element is on its own layer; otherwise the browser may still need to repaint.",
        "Elements get their own layer (are “promoted”) for reasons like an active transform/opacity animation, `will-change: transform`, 3D transforms, or `position: fixed` in some configurations. Promotion isn't free — each layer costs GPU memory for its texture — so `will-change` everywhere is an anti-pattern. Promote the few things you actually animate.",
        "One honest caveat: “composite-only” assumes the texture is already rasterized. A `scale` animation on a promoted layer re-samples the existing texture (which can look slightly blurry mid-flight); browsers may re-raster at the final scale. The mental model *layout properties = main thread, transform/opacity = compositor* is the accurate 95% version.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: the jank race",
      component: FpsRaceDemo,
      caption:
        "Two identical cards animate left-to-right with CSS keyframes — one via `left`, one via `transform`. Start the race, then raise the main-thread load slider (a real busy-wait inside a rAF loop; the FPS meter counts real frames). Watch the left-animated card degrade in lockstep with the FPS number while the transform card keeps gliding on the compositor thread.",
    },
    {
      kind: "text",
      heading: "Three ways to drive an animation",
      body: [
        "**CSS transitions & animations** are declarative: you state the endpoints (or keyframes) and the browser interpolates. Their superpower is *off-main-thread eligibility* — a CSS animation of transform/opacity can run entirely on the compositor. Their limitation is dynamism: endpoints are baked into stylesheets, and reacting to live input mid-animation gets awkward.",
        "**requestAnimationFrame** hands you a callback before each frame, on the main thread, always. Full control — physics, springs, drawing to canvas, interruptible gestures — but you inherit main-thread risk: if a long task blocks, your rAF doesn't run and your animation visibly hitches (the event-loop exhibit shows exactly where rAF sits in the frame). Never animate with `setInterval`; it isn't frame-aligned and drifts.",
        "**The Web Animations API (WAAPI)** — `element.animate(keyframes, options)` — is the best of both: imperative creation, playback control (`pause()`, `reverse()`, `playbackRate`), promises on finish, *and* the same compositor eligibility as CSS animations when you stick to transform/opacity. Under the hood, CSS animations and WAAPI feed the same engine timeline.",
      ],
    },
    {
      kind: "code",
      heading: "The same slide, three ways",
      language: "js",
      code: `/* 1 — CSS (declarative, compositor-eligible) */
// .card { transition: transform 300ms ease-out; }
// .card.open { transform: translateX(240px); }
card.classList.add("open");

/* 2 — rAF (main thread, maximal control) */
function slide(t0) {
  const t = Math.min((performance.now() - t0) / 300, 1);
  const eased = 1 - Math.pow(1 - t, 3);          // cubic ease-out
  card.style.transform = \`translateX(\${eased * 240}px)\`;
  if (t < 1) requestAnimationFrame(() => slide(t0));
}
requestAnimationFrame(() => slide(performance.now()));

/* 3 — WAAPI (imperative + compositor-eligible) */
const anim = card.animate(
  [{ transform: "translateX(0)" }, { transform: "translateX(240px)" }],
  { duration: 300, easing: "ease-out", fill: "forwards" },
);
anim.finished.then(() => console.log("done"));`,
    },
    {
      kind: "text",
      heading: "Easing: motion with mass",
      body: [
        "Linear motion looks robotic because nothing physical moves at constant velocity. Easing curves remap animation progress: `ease-out` (fast start, gentle landing) suits elements *entering* — they respond instantly, then settle. `ease-in` suits elements *leaving*. `ease-in-out` suits movement within the screen.",
        "All CSS keyword easings are **cubic Béziers** — `ease` is `cubic-bezier(0.25, 0.1, 0.25, 1)` — and you can author your own: `cubic-bezier(0.2, 0.8, 0.2, 1)` is a popular “swift with a soft landing” curve. Béziers can't overshoot-and-oscillate like real springs, which is why physics-based libraries (and framer-motion's spring type, used throughout this museum's exhibits) simulate springs frame-by-frame instead — necessarily on the main thread via rAF, or pre-sampled into keyframes.",
        "Also respect `prefers-reduced-motion`: it's a media query, users set it at the OS level, and honoring it (reduce or remove non-essential motion) is both an accessibility requirement and a one-liner.",
      ],
    },
    {
      kind: "text",
      heading: "FLIP: layout animations at compositor prices",
      body: [
        "Sometimes the thing you want to animate *is* layout: a card expanding into a detail view, a list item moving to a new position, a shared element flying between pages. Animating `width`/`top` directly would thrash layout every frame. The **FLIP** technique (Paul Lewis, Google) inverts the problem: let layout jump instantly, then animate the *appearance* of movement with transforms.",
        "**F**irst — measure the element's rectangle before the change (`getBoundingClientRect`). **L**ast — apply the real change (add the class, reorder the DOM), and measure again. **I**nvert — set `transform: translate(first − last)` with no transition, so the element is laid out at its destination but *drawn* at its origin; the user never sees the jump. **P**lay — enable a transform transition and remove the transform. The element glides to where it already is.",
        "The result: exactly **two** layout passes total (one per measurement) instead of one per frame, and the animated frames are pure compositor work. This is precisely how framer-motion's `layout` prop and the exhibits' reordering animations work under the hood.",
      ],
    },
    {
      kind: "demo",
      heading: "Demo: FLIP, step by step",
      component: FlipDemo,
      caption:
        "Drive each FLIP phase yourself. The rect readouts are live getBoundingClientRect() values. The magic moment is step 3: layout says “bottom-right” while the transform draws it top-left — then step 4 animates only transform.",
    },
    {
      kind: "code",
      heading: "FLIP in ~12 lines",
      language: "js",
      code: `const first = el.getBoundingClientRect();     // F
el.classList.add("expanded");                 // L (layout jumps)
const last = el.getBoundingClientRect();

const dx = first.left - last.left;
const dy = first.top  - last.top;
el.style.transform = \`translate(\${dx}px, \${dy}px)\`;  // I
el.style.transition = "none";

requestAnimationFrame(() => {                 // P — next frame:
  el.style.transition = "transform 300ms cubic-bezier(.2,.8,.2,1)";
  el.style.transform = "";                    // glide to identity
});`,
      caption:
        "Two layout passes total, then compositor-only frames. The double-rAF trick in the demo ensures the inverted state is rendered before the transition starts.",
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt:
            "The main thread is blocked by a 500ms task. Which animation keeps running smoothly?",
          options: [
            "A rAF loop updating transform",
            "A CSS animation of left",
            "A CSS animation of transform on a promoted layer",
            "None — all animation stops when the main thread blocks",
          ],
          answer: 2,
          explanation:
            "Composited transform/opacity animations run on the compositor thread, which doesn't wait for the main thread. rAF callbacks and `left` animations both need the main thread every frame, so they freeze for the full 500ms — exactly what the jank-race demo shows.",
        },
        {
          prompt: "Why does animating width cost more than animating transform?",
          options: [
            "width values are harder to interpolate numerically",
            "width changes dirty layout (and then paint), which must run on the main thread each frame; transform can be applied at composite time",
            "transform is GPU-accelerated only in Chromium",
            "width triggers a MutationObserver on every frame",
          ],
          answer: 1,
          explanation:
            "Geometry properties invalidate layout — the element, its subtree, and often ancestors must be re-laid-out, then repainted, per frame, on the main thread. A transform on a composited layer just changes the matrix used when the GPU draws the existing texture.",
        },
        {
          prompt: "In FLIP, what does the Invert step achieve?",
          options: [
            "It reverses the animation direction for a bounce effect",
            "It caches the element's texture on the GPU",
            "It transforms the element from its new layout position back to its old visual position, hiding the layout jump",
            "It forces a style recalc so the transition can start",
          ],
          answer: 2,
          explanation:
            "After the real (instant) layout change, Invert applies transform: translate(first − last) with transitions off. Layout says “destination”, pixels say “origin” — so the user never perceives the jump, and Play can animate pure transform from there.",
        },
        {
          prompt: "When is requestAnimationFrame the right choice over CSS/WAAPI?",
          options: [
            "Whenever you want the smoothest possible animation",
            "For interruptible, physics- or input-driven motion (springs, drag gestures, canvas) where you compute each frame",
            "Never — it is deprecated in favor of WAAPI",
            "For any animation longer than one second",
          ],
          answer: 1,
          explanation:
            "rAF gives per-frame control on the main thread — necessary for simulations and gesture-driven motion that declarative keyframes can't express. For simple property animations, CSS/WAAPI are equal or better because they can leave the main thread entirely.",
        },
      ],
    },
    {
      kind: "text",
      heading: "The checklist",
      body: [
        "Animate `transform` and `opacity` first; reach for geometry properties only when no transform equivalent exists — and then consider FLIP. Promote deliberately (`will-change` on the few animated elements, not globally). Drive dynamic motion with WAAPI or rAF, declarative motion with CSS. Ease everything; respect `prefers-reduced-motion`.",
        "And verify, don't assume: DevTools' Performance panel shows you per-frame main-thread work, and the Rendering tab's “Paint flashing” exposes accidental repaints. If your animation is green (compositor) in the timeline, a busy main thread can't touch it — as the race demo proved.",
        "Next stops: the *Compositor* exhibit for the layer architecture behind all of this, and the *Event Loop* exhibit to see exactly where rAF callbacks land inside a frame.",
      ],
    },
  ],
};
