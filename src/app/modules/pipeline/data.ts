import type { SimStep } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Stations & 3D layout                                               */
/* ------------------------------------------------------------------ */

export type Station = "dom" | "cssom" | "render" | "layout" | "paint" | "composite";

export interface PipeNode {
  id: string;
  label: string;
  sublabel?: string;
  /** Sublabel used once layout has annotated geometry. */
  geom?: string;
  pos: [number, number, number];
  size?: [number, number, number];
  color?: string;
  stations: Station[];
  /** Shown in the click-to-inspect panel. */
  info: string;
}

const CYAN = "#22d3ee";
const VIOLET = "#a78bfa";
const PINK = "#f472b6";
const ORANGE = "#fb923c";
const BLUE = "#60a5fa";

export const NODES: PipeNode[] = [
  /* --- DOM tree ----------------------------------------------------- */
  { id: "dom-html", label: "html", pos: [-3.4, 6.9, 0], color: CYAN, stations: ["dom"], size: [1.35, 0.62, 0.4], info: "Root element of the DOM tree, built by the HTML parser." },
  { id: "dom-head", label: "head", pos: [-4.7, 6.0, 0], color: CYAN, stations: ["dom"], size: [1.35, 0.62, 0.4], info: "Holds metadata. Generates no boxes — it will be dropped from the render tree." },
  { id: "dom-body", label: "body", pos: [-2.1, 6.0, 0], color: CYAN, stations: ["dom"], size: [1.35, 0.62, 0.4], info: "The visible document root. Gets a renderer in the render tree." },
  { id: "dom-h1", label: "h1", pos: [-3.5, 5.1, 0], color: CYAN, stations: ["dom"], size: [1.2, 0.62, 0.4], info: "Heading with text “Hello”. Visible → gets a renderer." },
  { id: "dom-div", label: "div.box", pos: [-2.1, 5.1, 0], color: CYAN, stations: ["dom"], size: [1.2, 0.62, 0.4], info: "Styled box with a transform — later promoted to its own GPU layer." },
  { id: "dom-p", label: "p.hidden", sublabel: "display:none", pos: [-0.7, 5.1, 0], color: CYAN, stations: ["dom"], size: [1.3, 0.62, 0.4], info: "display:none — the element exists in the DOM but generates no box: excluded from the render tree, layout, paint… everything below." },

  /* --- CSSOM -------------------------------------------------------- */
  { id: "css-sheet", label: "stylesheet", pos: [3.4, 6.9, 0], color: VIOLET, stations: ["cssom"], size: [1.5, 0.62, 0.4], info: "CSSStyleSheet parsed from styles.css — a database of rules, not yet tied to any element." },
  { id: "css-r1", label: "body { }", pos: [1.5, 6.0, 0], color: VIOLET, stations: ["cssom"], size: [1.25, 0.62, 0.4], info: "body { background:#0b0b12; color:#e8e8f2 }" },
  { id: "css-r2", label: "h1 { }", pos: [2.8, 6.0, 0], color: VIOLET, stations: ["cssom"], size: [1.15, 0.62, 0.4], info: "h1 { font-size:32px; margin:16px }" },
  { id: "css-r3", label: ".hidden", sublabel: "display:none", pos: [4.1, 6.0, 0], color: VIOLET, stations: ["cssom"], size: [1.25, 0.62, 0.4], info: ".hidden { display:none } — this declaration removes p.hidden from the render tree." },
  { id: "css-r4", label: "::before", sublabel: "content:'★'", pos: [5.4, 6.0, 0], color: VIOLET, stations: ["cssom"], size: [1.25, 0.62, 0.4], info: "div.box::before { content:'★' } — creates a box with no DOM element behind it." },

  /* --- Render tree (+ layout geometry) ------------------------------ */
  { id: "r-body", label: "body", geom: "0,0 · 800×600", pos: [0, 3.6, 0], color: PINK, stations: ["render", "layout"], size: [1.5, 0.66, 0.42], info: "RenderObject for body. Layout: x0 y0, 800×600. Computed style attached." },
  { id: "r-h1", label: "h1", geom: "16,16 · 768×40", pos: [-2.0, 2.7, 0], color: PINK, stations: ["render", "layout"], size: [1.35, 0.62, 0.4], info: "RenderObject for h1 “Hello”. Layout: x16 y16, 768×40." },
  { id: "r-div", label: "div.box", geom: "16,72 · 200×120", pos: [0, 2.7, 0], color: PINK, stations: ["render", "layout"], size: [1.35, 0.62, 0.4], info: "RenderObject for div.box. Layout: x16 y72, 200×120. Has transform → compositing candidate." },
  { id: "r-before", label: "::before", geom: "24,90 · 24×24", pos: [2.0, 2.7, 0], color: PINK, stations: ["render", "layout"], size: [1.35, 0.62, 0.4], info: "Renderer for div.box::before — exists only in the render tree; no DOM node." },

  /* --- Paint: display list ------------------------------------------ */
  { id: "pc1", label: "1 drawRect", sublabel: "body bg 800×600", pos: [-2.9, 0.4, 0], color: ORANGE, stations: ["paint"], size: [1.7, 0.66, 0.36], info: "DisplayItem #1 — fill the body background. Backgrounds paint before content." },
  { id: "pc2", label: "2 drawText", sublabel: "“Hello” @16,46", pos: [-1.0, 0.4, 0], color: ORANGE, stations: ["paint"], size: [1.7, 0.66, 0.36], info: "DisplayItem #2 — glyph run for the h1 text." },
  { id: "pc3", label: "3 drawRRect", sublabel: ".box @16,72", pos: [0.9, 0.4, 0], color: ORANGE, stations: ["paint"], size: [1.7, 0.66, 0.36], info: "DisplayItem #3 — rounded rect for div.box. Recorded into the .box layer's list." },
  { id: "pc4", label: "4 drawGlyph", sublabel: "★ @24,90", pos: [2.8, 0.4, 0], color: ORANGE, stations: ["paint"], size: [1.7, 0.66, 0.36], info: "DisplayItem #4 — the ::before star, painted above its parent's background." },

  /* --- Composite ----------------------------------------------------- */
  { id: "layer-root", label: "Layer #0", sublabel: "root · 800×600", pos: [-1.8, -1.7, 0], color: BLUE, stations: ["composite"], size: [2.5, 1.3, 0.14], info: "Root GraphicsLayer: body background + h1 text rasterized into tiles." },
  { id: "layer-div", label: "Layer #1", sublabel: ".box · transform", pos: [1.8, -1.7, 0], color: BLUE, stations: ["composite"], size: [2.2, 1.2, 0.14], info: "Own layer for div.box (transform + will-change). Can move without repainting anything." },
  { id: "frame", label: "◼ Frame", sublabel: "presented · 60 fps", pos: [0, -3.6, 0], color: "#e8e8f2", stations: ["composite"], size: [3.2, 1.6, 0.14], info: "The compositor draws both layers' quads on the GPU; the frame is presented to the display." },
];

export const NODE_BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n]));

export interface PipeEdge {
  id: string;
  from: string;
  to: string;
  /** wire group used for step-driven activation */
  group: "dom" | "cssom" | "render" | "fuse" | "paint" | "composite";
}

export const EDGES: PipeEdge[] = [
  { id: "e1", from: "dom-html", to: "dom-head", group: "dom" },
  { id: "e2", from: "dom-html", to: "dom-body", group: "dom" },
  { id: "e3", from: "dom-body", to: "dom-h1", group: "dom" },
  { id: "e4", from: "dom-body", to: "dom-div", group: "dom" },
  { id: "e5", from: "dom-body", to: "dom-p", group: "dom" },
  { id: "e6", from: "css-sheet", to: "css-r1", group: "cssom" },
  { id: "e7", from: "css-sheet", to: "css-r2", group: "cssom" },
  { id: "e8", from: "css-sheet", to: "css-r3", group: "cssom" },
  { id: "e9", from: "css-sheet", to: "css-r4", group: "cssom" },
  { id: "f1", from: "dom-body", to: "r-body", group: "fuse" },
  { id: "f2", from: "css-sheet", to: "r-body", group: "fuse" },
  { id: "e10", from: "r-body", to: "r-h1", group: "render" },
  { id: "e11", from: "r-body", to: "r-div", group: "render" },
  { id: "e12", from: "r-div", to: "r-before", group: "render" },
  { id: "p1", from: "r-body", to: "pc1", group: "paint" },
  { id: "p2", from: "r-h1", to: "pc2", group: "paint" },
  { id: "p3", from: "r-div", to: "pc3", group: "paint" },
  { id: "p4", from: "r-before", to: "pc4", group: "paint" },
  { id: "c1", from: "pc1", to: "layer-root", group: "composite" },
  { id: "c2", from: "pc2", to: "layer-root", group: "composite" },
  { id: "c3", from: "pc3", to: "layer-div", group: "composite" },
  { id: "c4", from: "pc4", to: "layer-div", group: "composite" },
  { id: "c5", from: "layer-root", to: "frame", group: "composite" },
  { id: "c6", from: "layer-div", to: "frame", group: "composite" },
];

/* ------------------------------------------------------------------ */
/* Frames                                                             */
/* ------------------------------------------------------------------ */

export interface PipeFrame extends SimStep {
  /** Stations currently "powered" — others dim when this is non-empty. */
  lit: Station[];
  /** Where the traveling pulse sits (world coords), or null to hide it. */
  pulse: [number, number, number] | null;
  showRender: boolean;
  /** head / p.hidden marked as dropped (red ✕ + dim). */
  dropped: boolean;
  showBefore: boolean;
  /** 0 = no geometry, 1 = body only, 4 = all render nodes annotated. */
  geomCount: 0 | 1 | 4;
  paintCount: 0 | 2 | 4;
  showLayers: boolean;
  showFrame: boolean;
  activeWires: PipeEdge["group"][];
  badge?: { text: string; color: string };
}

const DISPLAY_LIST = [
  "1 drawRect   0,0 800×600  fill #0b0b12   (body bg)",
  "2 drawText   16,46  “Hello”  32px        (h1)",
  "3 drawRRect  16,72 200×120  fill #22d3ee (div.box)",
  "4 drawGlyph  24,90  “★”                  (::before)",
];

const LAYERS = [
  { layer: "Layer #0 (root)", contents: ["body bg", "h1 text"], reason: "document root" },
  { layer: "Layer #1 (.box)", contents: ["div.box rect", "::before ★"], reason: "transform + will-change" },
];

const renderTreeInspect = (geom: boolean, before: boolean) => ({
  "RenderView (800×600)": {
    body: {
      ...(geom ? { rect: "0,0 800×600" } : {}),
      children: {
        h1: geom ? { rect: "16,16 768×40", text: "“Hello”" } : { text: "“Hello”" },
        "div.box": {
          ...(geom ? { rect: "16,72 200×120" } : {}),
          ...(before
            ? { "::before": geom ? { rect: "24,90 24×24", content: "“★”" } : { content: "“★”" } }
            : {}),
        },
      },
    },
    dropped: ["head (no box)", "p.hidden (display:none)"],
  },
});

export const PIPE_FRAMES: PipeFrame[] = [
  {
    id: "f1",
    title: "The assembly line",
    narration:
      "Welcome to the museum's centerpiece: the critical rendering path as a machine you can walk around — drag to orbit, scroll to zoom. Five stations turn two trees at the top into the glowing frame at the bottom. Every frame your browser shows went through this.",
    lit: [],
    pulse: null,
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 4, showLayers: true, showFrame: true,
    activeWires: [],
    inspect: { stations: ["1 · DOM + CSSOM", "2 · Style → Render tree", "3 · Layout", "4 · Paint", "5 · Composite"] },
  },
  {
    id: "f2",
    title: "Input 1: the DOM",
    narration:
      "The HTML parser delivered this tree: html, head, body, an h1, a styled div — and a p with class 'hidden'. The DOM is pure structure and content. It says nothing about position, size or color; it doesn't even know what's visible.",
    lit: ["dom"],
    pulse: [-3.4, 6.9, 0],
    showRender: false, dropped: false, showBefore: false, geomCount: 0, paintCount: 0, showLayers: false, showFrame: false,
    activeWires: ["dom"],
    highlight: ["dom-html", "dom-head", "dom-body", "dom-h1", "dom-div", "dom-p"],
    inspect: { DOM: { html: { head: "…", body: { h1: "“Hello”", "div.box": "…", "p.hidden": "class=hidden" } } } },
  },
  {
    id: "f3",
    title: "Input 2: the CSSOM",
    narration:
      "And the CSS parser delivered this one: a stylesheet holding four rules, including '.hidden { display:none }' and a '::before' with content. The CSSOM knows all about appearance but nothing about which elements exist. Two half-blind trees.",
    lit: ["cssom"],
    pulse: [3.4, 6.9, 0],
    showRender: false, dropped: false, showBefore: false, geomCount: 0, paintCount: 0, showLayers: false, showFrame: false,
    activeWires: ["cssom"],
    highlight: ["css-sheet", "css-r1", "css-r2", "css-r3", "css-r4"],
    inspect: { CSSOM: { "body {}": "background, color", "h1 {}": "font-size, margin", ".hidden {}": "display:none", "div.box::before": "content:'★'" } },
  },
  {
    id: "f4",
    title: "Style: matching the two trees",
    narration:
      "Station two runs style recalculation: for every DOM element, find the matching rules and cascade them into a computed style — every property resolved to a concrete value. This is where the two trees finally meet.",
    lit: ["dom", "cssom"],
    pulse: [0, 5.2, 0],
    showRender: false, dropped: false, showBefore: false, geomCount: 0, paintCount: 0, showLayers: false, showFrame: false,
    activeWires: ["dom", "cssom"],
    inspect: {
      computedStyles: {
        body: { background: "#0b0b12", color: "#e8e8f2", display: "block" },
        h1: { "font-size": "32px", display: "block" },
        "div.box": { display: "block", transform: "translateX(0)", "will-change": "transform" },
        "p.hidden": { display: "none" },
      },
    },
  },
  {
    id: "f5",
    title: "Fusion: the render tree",
    narration:
      "DOM structure plus computed style fuses into a third tree: the render tree — one renderer per thing that will actually be visible, each carrying its style. Watch the wires: this tree is built fresh from both inputs.",
    lit: ["render"],
    pulse: [0, 3.6, 0],
    showRender: true, dropped: false, showBefore: false, geomCount: 0, paintCount: 0, showLayers: false, showFrame: false,
    activeWires: ["fuse", "render"],
    highlight: ["r-body", "r-h1", "r-div"],
    inspect: renderTreeInspect(false, false),
  },
  {
    id: "f6",
    title: "Drop-outs: head and display:none",
    narration:
      "Two DOM nodes don't make the cut. head produces no box — metadata never renders. And p.hidden matched '.hidden { display:none }', so it generates no box either: it vanishes from everything downstream. (visibility:hidden is different — that keeps its box, it just paints nothing.)",
    lit: ["render"],
    pulse: [0, 3.6, 0],
    showRender: true, dropped: true, showBefore: false, geomCount: 0, paintCount: 0, showLayers: false, showFrame: false,
    activeWires: ["render"],
    highlight: ["dom-head", "dom-p", "css-r3"],
    inspect: {
      droppedFromRenderTree: {
        head: "generates no box (metadata)",
        "p.hidden": "display:none → no box, no layout, no paint",
      },
      note: "visibility:hidden would keep the box (it still takes space)",
    },
  },
  {
    id: "f7",
    title: "Join-ins: ::before appears",
    narration:
      "The reverse also happens: 'div.box::before { content:★ }' creates a renderer with no DOM element behind it. Pseudo-elements are invisible to querySelector and the DOM inspector's tree, yet here they are — real boxes in the render tree.",
    lit: ["render"],
    pulse: [2.0, 2.7, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 0, paintCount: 0, showLayers: false, showFrame: false,
    activeWires: ["render"],
    highlight: ["r-before", "css-r4"],
    inspect: renderTreeInspect(false, true),
  },
  {
    id: "f8",
    title: "The render tree, complete",
    narration:
      "Four renderers: body, h1, div.box, and the pseudo ::before. Not the DOM (p.hidden is gone, ::before is here), not the CSSOM (it's element-shaped) — a purpose-built tree of exactly what needs pixels. Now it needs geometry.",
    lit: ["render"],
    pulse: [0, 3.1, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 0, paintCount: 0, showLayers: false, showFrame: false,
    activeWires: ["render"],
    highlight: ["r-body", "r-h1", "r-div", "r-before"],
    inspect: renderTreeInspect(false, true),
  },
  {
    id: "f9",
    title: "Layout: geometry for the root",
    narration:
      "Station three: layout (Blink calls it LayoutNG). Starting from the viewport — 800×600 here — each renderer computes its exact position and size. Constraints flow down (available width), sizes bubble back up. body claims the full viewport.",
    lit: ["layout"],
    pulse: [0, 3.6, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 1, paintCount: 0, showLayers: false, showFrame: false,
    activeWires: ["render"],
    highlight: ["r-body"],
    inspect: { layout: { viewport: "800×600", body: { x: 0, y: 0, width: 800, height: 600 }, children: "pending…" } },
  },
  {
    id: "f10",
    title: "Layout: geometry for everyone",
    narration:
      "One pass later, every renderer wears exact coordinates: h1 at 16,16 sized 768×40; the box at 16,72 sized 200×120; the star glyph inside it. Layout is the pipeline's most expensive stage — geometry is relational, so one changed width can ripple through the whole tree.",
    lit: ["layout"],
    pulse: [0, 2.7, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 0, showLayers: false, showFrame: false,
    activeWires: ["render"],
    highlight: ["r-h1", "r-div", "r-before"],
    inspect: renderTreeInspect(true, true),
  },
  {
    id: "f11",
    title: "Paint: recording, not painting",
    narration:
      "Station four is misleadingly named. Paint doesn't touch pixels — it records a display list: an ordered list of draw commands. Order is everything: the body background must be command #1 or it would cover the text.",
    lit: ["paint"],
    pulse: [0, 0.4, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 2, showLayers: false, showFrame: false,
    activeWires: ["paint"],
    highlight: ["pc1", "pc2"],
    inspect: { displayList: DISPLAY_LIST.slice(0, 2), ordering: "backgrounds → block content → floats → inline/text (per stacking context)" },
  },
  {
    id: "f12",
    title: "The display list completes",
    narration:
      "Four commands: rect, text, rounded rect, glyph. This list is compact, replayable and diffable — Blink stores it as cc::PaintRecord. Next frame, unchanged regions simply reuse their recording. Painting order follows stacking contexts, which the Layout exhibit explores.",
    lit: ["paint"],
    pulse: [2.8, 0.4, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 4, showLayers: false, showFrame: false,
    activeWires: ["paint"],
    highlight: ["pc3", "pc4"],
    inspect: { displayList: DISPLAY_LIST },
  },
  {
    id: "f13",
    title: "Layerize: who gets a GPU layer?",
    narration:
      "Station five splits the page into compositor layers. div.box has a transform and will-change: transform, so it's promoted to its own layer; everything else shares the root layer. Each layer's display items are rasterized separately — that separation is the secret of cheap animation.",
    lit: ["composite"],
    pulse: [0, -1.7, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 4, showLayers: true, showFrame: false,
    activeWires: ["composite"],
    highlight: ["layer-root", "layer-div"],
    inspect: { layers: LAYERS },
  },
  {
    id: "f14",
    title: "Raster: pixels at last",
    narration:
      "Worker threads replay each layer's display list into tiles — actual pixels now — and upload them as GPU textures. This happens off the main thread, in Chrome partly in the GPU process. Your JavaScript could be busy right now and raster wouldn't care.",
    lit: ["composite"],
    pulse: [-1.8, -1.7, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 4, showLayers: true, showFrame: false,
    activeWires: ["composite"],
    highlight: ["layer-root", "layer-div"],
    inspect: { raster: { tiles: "256×256 each", threads: "raster worker pool", output: "GPU textures" }, layers: LAYERS },
  },
  {
    id: "f15",
    title: "Draw: the frame is presented",
    narration:
      "The compositor thread positions each layer's textured quads, the GPU draws them, and the frame is handed to the display. Sixteen milliseconds per frame at 60 Hz — and this whole machine ran inside one of them. That's a full pipeline pass.",
    lit: ["composite"],
    pulse: [0, -3.6, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 4, showLayers: true, showFrame: true,
    activeWires: ["composite"],
    highlight: ["frame"],
    inspect: { frame: { layers: 2, drawQuads: "2 textured quads", vsync: "16.7ms budget", presented: true } },
  },
  {
    id: "f16",
    title: "Invalidation: change something",
    narration:
      "Pages change — JavaScript pokes styles constantly. The crucial question: how far back up the machine must we go? The answer depends entirely on which property changed. Let's break something three different ways and watch which stations relight.",
    lit: [],
    pulse: null,
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 4, showLayers: true, showFrame: true,
    activeWires: [],
    inspect: { question: "style change → which stages re-run?", experiments: ["background-color", "width", "transform"] },
  },
  {
    id: "f17",
    title: "background → repaint only",
    narration:
      "box.style.background = 'hotpink'. Style recalcs, but the geometry is untouched — layout is skipped entirely. Paint re-records the box's display items, raster refreshes its tiles, composite draws. Cheap-ish: a 'paint-only' change.",
    lit: ["paint", "composite"],
    pulse: [0.9, 0.4, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 4, showLayers: true, showFrame: true,
    activeWires: ["paint", "composite"],
    highlight: ["pc3"],
    badge: { text: ".box { background: hotpink }  →  style → paint → composite (layout skipped)", color: "#fb923c" },
    inspect: { change: "background-color", rerun: ["style recalc", "paint", "raster", "composite"], skipped: ["layout"] },
  },
  {
    id: "f18",
    title: "width → layout, then everything",
    narration:
      "box.style.width = '300px'. Now geometry is stale: layout re-runs for the box and anything its size can push around, then paint re-records, then composite. The dreaded full pass. Do this in a loop while reading offsetWidth and you get layout thrashing.",
    lit: ["layout", "paint", "composite"],
    pulse: [0, 2.7, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 4, showLayers: true, showFrame: true,
    activeWires: ["render", "paint", "composite"],
    highlight: ["r-div", "pc3"],
    badge: { text: ".box { width: 300px }  →  style → layout → paint → composite", color: "#f87171" },
    inspect: { change: "width", rerun: ["style recalc", "layout (box + neighbors)", "paint", "raster", "composite"], skipped: [] },
  },
  {
    id: "f19",
    title: "transform → composite only",
    narration:
      "box.style.transform = 'translateX(80px)'. The box has its own layer, so nothing needs re-layout or repaint — the compositor thread just moves the existing texture and redraws. Main thread not required: this is why transform and opacity animations stay silky even when JavaScript is busy.",
    lit: ["composite"],
    pulse: [1.8, -1.7, 0],
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 4, showLayers: true, showFrame: true,
    activeWires: ["composite"],
    highlight: ["layer-div"],
    badge: { text: ".box { transform: translateX(80px) }  →  composite only (compositor thread)", color: "#4ade80" },
    inspect: { change: "transform", rerun: ["composite (compositor thread)"], skipped: ["style*", "layout", "paint", "raster"], note: "*compositor-driven; main thread sees nothing until the animation ends" },
  },
  {
    id: "f20",
    title: "Reading the machine",
    narration:
      "The rule of the machine: the higher a change enters, the more it costs. Geometry → layout pass; visuals → paint pass; transform/opacity → compositor only. When you optimize animations or hunt jank, you're really choosing an entry floor for this machine. The Layout, Paint and Compositor halls each zoom into one station.",
    lit: [],
    pulse: null,
    showRender: true, dropped: true, showBefore: true, geomCount: 4, paintCount: 4, showLayers: true, showFrame: true,
    activeWires: [],
    inspect: {
      cheatSheet: {
        "layout+paint+composite": ["width", "height", "margin", "font-size", "top/left"],
        "paint+composite": ["background", "color", "box-shadow", "border-radius"],
        "composite only": ["transform", "opacity", "filter (on own layer)"],
      },
    },
  },
];
