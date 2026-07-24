import type { SimStep, SourceSample } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Layer model. All positions in world units; z lifts toward camera.  */
/* Every frame is a pure function of the step index.                  */
/* ------------------------------------------------------------------ */

export interface CompLayer {
  id: string;
  label: string;
  sub: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export const COMP_LAYERS: CompLayer[] = [
  { id: "bg", label: "page background", sub: "root scroller backdrop", x: 0, y: 0, w: 6.6, h: 4.2, color: "#475569" },
  { id: "content", label: "content", sub: "scrolling document", x: -0.35, y: -0.25, w: 5.4, h: 3.3, color: "#60a5fa" },
  { id: "card", label: ".card", sub: "transform animation", x: 1.75, y: -0.7, w: 1.9, h: 1.25, color: "#f472b6" },
  { id: "header", label: "sticky header", sub: "position: sticky", x: 0, y: 1.7, w: 6.2, h: 0.66, color: "#34d399" },
  { id: "scrollbar", label: "scrollbar", sub: "overlay scrollbar", x: 3.12, y: 0, w: 0.14, h: 3.9, color: "#fbbf24" },
];

export const LAYER_REASONS: Record<string, string> = {
  bg: "root layer — the scroller's background",
  content: "scrolling contents get their own layer so scroll = move a texture",
  card: "animating transform → promoted so the compositor can move it alone",
  header: "sticky: must hold still while content slides beneath it",
  scrollbar: "drawn by the compositor so it never lags the scroll",
};

const Z_FLAT: Record<string, number> = { bg: 0, content: 0.03, card: 0.06, header: 0.09, scrollbar: 0.12 };
const Z_EXPLODED: Record<string, number> = { bg: 0, content: 0.55, card: 1.1, header: 1.65, scrollbar: 2.1 };

export type CardAnim = "none" | "spin" | "fade" | "width" | "scale";

export interface LaneBlock {
  label: string;
  w: number; // percentage of lane width
  tone: "js" | "layout" | "paint" | "raster" | "commit" | "tick" | "idle";
}

export interface CompFrame {
  z: Record<string, number>;
  scroll: number; // world units the content layer has moved up
  cardAnim: CardAnim;
  showQuads: boolean;
  present: boolean;
  lanes: { main: LaneBlock[]; comp: LaneBlock[]; caption: string } | null;
  dimExcept?: string[];
  note: string;
}

const ticks = (n: number, label = "frame"): LaneBlock[] =>
  Array.from({ length: n }, () => ({ label, w: 100 / n - 2, tone: "tick" as const }));

const LONG_JS: LaneBlock[] = [{ label: "long JS task (280ms)", w: 88, tone: "js" }];
const JANK_MAIN: LaneBlock[] = [
  { label: "style", w: 10, tone: "js" },
  { label: "layout", w: 22, tone: "layout" },
  { label: "paint", w: 20, tone: "paint" },
  { label: "raster", w: 14, tone: "raster" },
  { label: "style", w: 10, tone: "js" },
  { label: "layout", w: 22, tone: "layout" },
];
const IDLE: LaneBlock[] = [{ label: "idle", w: 96, tone: "idle" }];

export function compFrame(i: number): CompFrame {
  const base: CompFrame = {
    z: Z_EXPLODED,
    scroll: 0,
    cardAnim: "none",
    showQuads: false,
    present: false,
    lanes: null,
    note: "",
  };
  switch (i) {
    case 0:
      return { ...base, z: Z_FLAT, note: "the page as the user sees it" };
    case 1:
      return { ...base, note: "layer tree — drag to orbit the parallax" };
    case 2:
      return { ...base, note: "every layer has a recorded reason" };
    case 3:
      return { ...base, note: "the layer tree the compositor thread owns" };
    case 4:
      return { ...base, lanes: { main: LONG_JS, comp: ticks(8), caption: "a 280ms task lands on the main thread" }, note: "main thread: busy" };
    case 5:
      return { ...base, scroll: 0.5, lanes: { main: LONG_JS, comp: ticks(8, "scroll+draw"), caption: "scroll handled entirely on the compositor thread" }, note: "scrolling while main is blocked" };
    case 6:
      return { ...base, scroll: 1.1, lanes: { main: LONG_JS, comp: ticks(8, "scroll+draw"), caption: "still 60fps — main thread never consulted" }, note: "content slides under the sticky header" };
    case 7:
      return { ...base, scroll: 1.1, lanes: { main: LONG_JS, comp: ticks(8, "scroll+draw"), caption: "scroll offset lives on the layer, not in style" }, note: "scroll = translate a texture" };
    case 8:
      return { ...base, scroll: 0.4, cardAnim: "spin", lanes: { main: IDLE, comp: ticks(8, "anim tick"), caption: "transform animation ticked by the compositor" }, note: ".card { animation: spin } — transform only" };
    case 9:
      return { ...base, scroll: 0.4, cardAnim: "spin", lanes: { main: LONG_JS, comp: ticks(8, "anim tick"), caption: "main blocked again — the card doesn't care" }, note: "compositor animations survive main-thread jank" };
    case 10:
      return { ...base, scroll: 0.4, cardAnim: "spin", lanes: { main: LONG_JS, comp: ticks(8, "anim tick"), caption: "16.7ms budget met every frame" }, note: "60fps, zero main-thread work" };
    case 11:
      return { ...base, scroll: 0.4, cardAnim: "fade", lanes: { main: IDLE, comp: ticks(8, "anim tick"), caption: "opacity: multiply the texture's alpha at draw time" }, note: "opacity animation — same free ride" };
    case 12:
      return { ...base, scroll: 0.4, cardAnim: "fade", dimExcept: ["card"], lanes: { main: IDLE, comp: ticks(8, "anim tick"), caption: "no layout, no paint — just draw parameters" }, note: "why only transform & opacity are 'free'" };
    case 13:
      return { ...base, scroll: 0.4, showQuads: true, lanes: { main: IDLE, comp: [{ label: "generate draw quads", w: 46, tone: "commit" }, { label: "draw", w: 46, tone: "tick" }], caption: "each layer emits textured quads" }, note: "draw quads: GPU-ready geometry" };
    case 14:
      return { ...base, scroll: 0.4, z: { bg: 0, content: 0.05, card: 0.1, header: 0.15, scrollbar: 0.2 }, lanes: { main: IDLE, comp: [{ label: "draw quads → GL/Vulkan", w: 94, tone: "commit" }], caption: "viz (display compositor) flattens quads into one frame" }, note: "assembling the frame" };
    case 15:
      return { ...base, scroll: 0.4, z: Z_FLAT, present: true, lanes: { main: IDLE, comp: [{ label: "swap → screen", w: 94, tone: "tick" }], caption: "the frame is presented to the display" }, note: "frame presented ✓" };
    case 16:
      return { ...base, scroll: 0.4, cardAnim: "width", lanes: { main: JANK_MAIN, comp: [{ label: "waiting for commit…", w: 44, tone: "idle" }, { label: "draw", w: 20, tone: "tick" }], caption: "width change ⇒ style → layout → paint → raster, every frame" }, note: "counter-example: animating width" };
    case 17:
      return { ...base, scroll: 0.4, cardAnim: "width", lanes: { main: JANK_MAIN, comp: [{ label: "waiting…", w: 60, tone: "idle" }, { label: "draw", w: 16, tone: "tick" }], caption: "frames miss the 16.7ms deadline — visible stutter" }, note: "~12fps: the janky path" };
    case 18:
      return { ...base, scroll: 0.4, cardAnim: "scale", lanes: { main: IDLE, comp: ticks(8, "anim tick"), caption: "transform: scaleX() — back on the fast path" }, note: "the fix: animate transform instead" };
    default:
      return { ...base, scroll: 0.4, cardAnim: "spin", lanes: { main: IDLE, comp: ticks(8, "anim tick"), caption: "main free for your app logic; compositor owns motion" }, note: "two threads, cleanly divided" };
  }
}

/* ---------------------------- inspect ------------------------------ */

function frameTimeline(i: number) {
  const mk = (n: number, ms: number, main: string, dropped = false) =>
    Array.from({ length: n }, (_, k) => ({
      frame: k + 1,
      mainThread: main,
      compositor: "draw + present",
      duration: `${ms}ms`,
      presented: !dropped || k % 4 === 0,
      missedDeadline: dropped && k % 4 !== 0,
    }));
  if (i >= 16 && i <= 17) return mk(6, 83, "style→layout→paint→raster (width changed)", true);
  if (i >= 4) return mk(6, 16.7, i === 8 || i === 11 || i === 18 || i >= 19 ? "idle" : "blocked by JS (doesn't matter)");
  return undefined;
}

/** Drop keys whose value is `undefined` so the Inspector stays clean. */
const prune = (o: unknown): unknown => JSON.parse(JSON.stringify(o));

function compInspect(i: number) {
  const f = compFrame(i);
  return {
    layerTree: COMP_LAYERS.map((l) => ({
      layer: l.label,
      reason: LAYER_REASONS[l.id],
      transform:
        l.id === "content"
          ? `translateY(${(f.scroll * 100).toFixed(0)}px)`
          : l.id === "card"
            ? f.cardAnim === "spin"
              ? "rotate(θ(t)) — ticked on compositor"
              : f.cardAnim === "scale"
                ? "scaleX(s(t)) — ticked on compositor"
                : "none"
            : "none",
      opacity: l.id === "card" && f.cardAnim === "fade" ? "α(t) — ticked on compositor" : 1,
      zOrder: f.z[l.id],
    })),
    scrollOffset: `${(f.scroll * 100).toFixed(0)}px (owned by compositor thread)`,
    animation:
      f.cardAnim === "none"
        ? undefined
        : {
            target: ".card",
            property: f.cardAnim === "width" ? "width (layout-inducing!)" : f.cardAnim === "fade" ? "opacity" : "transform",
            runsOn: f.cardAnim === "width" ? "main thread (forced)" : "compositor thread",
          },
    frameTimeline: frameTimeline(i),
    drawQuads: f.showQuads || i >= 14 ? COMP_LAYERS.map((l) => `quad(${l.label}: texture, transform, opacity)`) : undefined,
  };
}

/* ------------------------------ steps ------------------------------ */

export function compositorSteps(): SimStep[] {
  const defs: [string, string, string[]?][] = [
    [
      "One page, five textures",
      "This looks like an ordinary page, but you're seeing a composite: several GPU textures drawn in order, every frame. The paint exhibit made these textures — now let's see how the compositor plays them. Drag to orbit!",
    ],
    [
      "The layer stack",
      "Exploded view: page background, the scrolling content, an animated card, the sticky header, and even the scrollbar — each an independent GPU layer. The screen image is just these planes drawn back-to-front with their transforms and opacities.",
    ],
    [
      "Every layer has a reason",
      "Layers aren't free (each holds a texture: width × height × 4 bytes), so each one must justify itself: content scrolls, the card animates transform, the header must hold still over moving content, and the scrollbar must never lag. Click any layer for its record.",
      ["content", "card", "header", "scrollbar"],
    ],
    [
      "Two threads, two worlds",
      "Here's the architecture that makes browsers feel fast: the layer tree is owned by the compositor thread, a separate thread with its own copy of everything it needs. The main thread — where your JavaScript, layout and paint live — commits updates to it, but doesn't run it.",
    ],
    [
      "A long task lands",
      "Watch the thread lanes below: a 280ms JavaScript task just seized the main thread. On a single-threaded design, the page would now be frozen solid — no scrolling, no animation, nothing. Let's test that.",
    ],
    [
      "Scroll — while main is blocked",
      "The user scrolls… and it works. The compositor thread receives the input, adds the delta to the content layer's scroll offset, and redraws the quads. The content texture slides up under the pinned header. The main thread hasn't been asked a single question.",
      ["content"],
    ],
    [
      "Sliding under the sticky header",
      "More scrolling, still perfectly smooth. Notice the header layer holding its position while content passes beneath — that's why it got its own layer. The scrollbar layer updates its thumb, also compositor-side.",
      ["header", "scrollbar"],
    ],
    [
      "Scroll is just a translate",
      "The secret: scroll offset is stored as a property on the layer, not as a style. Scrolling changes one number and re-draws existing textures. No style recalc, no layout, no paint. (Caveat, honestly: a non-passive JS scroll listener or position-dependent effects can force the slow path.)",
    ],
    [
      "A transform animation starts",
      "The card begins a CSS animation on transform: rotate. Because transform doesn't affect layout or the painted pixels — only where the texture is drawn — the animation is handed entirely to the compositor thread, which ticks it every vsync.",
      ["card"],
    ],
    [
      "Main thread: blocked. Card: spinning",
      "Now the brutal test — another long JS task blocks main completely. The card keeps rotating at full frame rate, because the thread running the animation isn't the one that's blocked. This is a 'composited animation' in DevTools speak.",
      ["card"],
    ],
    [
      "60fps for free",
      "Check the frame timeline in Inspect: every frame is ~16.7ms, all green, while the main thread lane is solid JavaScript. This is the single biggest reason the advice 'animate transform, not top/left' exists.",
    ],
    [
      "Opacity: same free ride",
      "Opacity animations get the identical treatment: the compositor multiplies the layer's alpha when drawing its quads. The texture's pixels are untouched — no repaint, just a different blend. Fade-ins are compositor-cheap by construction.",
      ["card"],
    ],
    [
      "Why only these two?",
      "Transform and opacity are special because they change how a texture is drawn, never what's in it. Width changes what's IN the texture (and moves neighbors) — that needs layout and paint. Filter and clip-path sit in between: sometimes composited, often not. When in doubt, check DevTools.",
      ["card"],
    ],
    [
      "Draw quads",
      "Each frame, every layer emits draw quads — GPU-ready rectangles bundling a texture reference, a transform, an opacity, and a blend mode. The quad list is the compositor's entire output: a shopping list for the GPU.",
    ],
    [
      "Flatten into a frame",
      "The display compositor (Chromium's 'viz' process) gathers quads from every source — this page, the browser UI, even other tabs' surfaces — and issues the actual GL/Vulkan calls. The 3D stack flattens into a single 2D frame.",
    ],
    [
      "Present",
      "Buffer swap: the finished frame is handed to the display at vsync. Everything you've watched — scroll, spin, fade, flatten — happened without a single repaint. That's the composited fast path, end to end.",
    ],
    [
      "Counter-example: animating width",
      "Now the anti-pattern. The card animates width instead of transform. Width changes geometry, so every single frame must run: style recalc → layout (neighbors move!) → paint → raster → commit — all on the main thread. Watch the main lane light up.",
      ["card"],
    ],
    [
      "Jank, quantified",
      "Each frame's main-thread work takes ~80ms — five times the 16.7ms budget. The compositor can only draw when a commit arrives, so most vsyncs present a stale frame. Inspect shows the dropped frames. The card visibly stutters.",
      ["card"],
    ],
    [
      "The fix",
      "Same visual effect, different property: transform: scaleX(). Geometry untouched, pixels untouched — the animation returns to the compositor thread and main goes idle. (Trade-off to know: scaling stretches the texture, so contents can look momentarily soft.)",
      ["card"],
    ],
    [
      "A clean division of labor",
      "The mental model to keep: main thread produces content (DOM, style, layout, paint); the compositor thread presents it (scroll, transform, opacity, frames). Keep per-frame work off main, and your page stays interactive even when it's busy. Explore the layer tree in Inspect.",
    ],
  ];
  return defs.map(([title, narration, highlight], i) => ({
    id: `cmp-${i}`,
    title,
    narration,
    inspect: prune(compInspect(i)),
    highlight,
  }));
}

export const COMP_SOURCES: SourceSample[] = [
  {
    title: "page.css",
    language: "css",
    code: `header { position: sticky; top: 0; }     /* own layer */
.card {
  animation: spin 2s linear infinite;     /* compositor-driven */
}
@keyframes spin  { to { transform: rotate(360deg); } }

/* the janky version — forces layout+paint per frame: */
@keyframes bad   { to { width: 320px; } }
/* the fix — same look, compositor path: */
@keyframes good  { to { transform: scaleX(1.6); } }`,
  },
  {
    title: "blocking.js",
    language: "js",
    code: `// The long task that freezes the main thread…
button.addEventListener("click", () => {
  const t0 = performance.now();
  while (performance.now() - t0 < 280) { /* spin */ }
});
// …yet scrolling and the .card animation stay smooth:
// both run on the compositor thread.`,
  },
];
