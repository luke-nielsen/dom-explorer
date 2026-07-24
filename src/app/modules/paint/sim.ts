import type { SimStep, SourceSample } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* The mock page is 260 × 340 CSS px. Every frame of the exhibit is a  */
/* pure function of the step index so rewinding replays perfectly.     */
/* ------------------------------------------------------------------ */

export const PAGE_W = 260;
export const PAGE_H = 340;

export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Phase = "layers" | "record" | "raster" | "upload" | "done";

export function phaseFor(i: number): Phase {
  if (i <= 4) return "layers";
  if (i <= 12) return "record";
  if (i <= 17) return "raster";
  if (i <= 20) return "upload";
  return "done";
}

/* --------------------------- page elements ------------------------ */

export const EL = {
  body: { x: 0, y: 0, w: PAGE_W, h: PAGE_H },
  header: { x: 0, y: 0, w: PAGE_W, h: 44 },
  title: { x: 14, y: 14, w: 70, h: 16 },
  hero: { x: 8, y: 52, w: 244, h: 88 },
  para1: { x: 8, y: 150, w: 244, h: 10 },
  para2: { x: 8, y: 166, w: 196, h: 10 },
  video: { x: 8, y: 186, w: 244, h: 74 },
  button: { x: 8, y: 272, w: 116, h: 30 },
} satisfies Record<string, Region>;

/* ------------------------------ layers ---------------------------- */

export interface PaintLayer {
  id: string;
  name: string;
  reason: string;
  color: string;
}

export const LAYERS: PaintLayer[] = [
  { id: "doc", name: "Document", reason: "the base layer — everything not promoted", color: "#fb923c" },
  { id: "hero", name: "#hero img", reason: "will-change: transform", color: "#38bdf8" },
  { id: "video", name: "<video>", reason: "accelerated video frames", color: "#a78bfa" },
  { id: "header", name: "<header>", reason: "position: sticky over scrolling content (simplified)", color: "#34d399" },
];

export function layersVisible(i: number): number {
  if (i < 2) return 0;
  if (i === 2) return 1;
  if (i === 3) return 3;
  return 4;
}

/* --------------------------- display list ------------------------- */

export interface PaintCmd {
  id: string;
  text: string;
  target: Region;
  note?: string;
}

export const COMMANDS: PaintCmd[] = [
  { id: "c0", text: "clipRect(0, 0, 260, 340)", target: EL.body, note: "clip to the layer bounds" },
  { id: "c1", text: "drawRect(0, 0, 260, 340, bg#0f1420)", target: EL.body, note: "body background" },
  { id: "c2", text: "drawRect(0, 0, 260, 44, #1e293b)", target: EL.header, note: "header background" },
  { id: "c3", text: 'drawText("Nebula", 14, 28, 600 14px)', target: EL.title, note: "header text" },
  { id: "c4", text: "drawImage(hero.webp, 8, 52, 244×88)", target: EL.hero, note: "replaced content" },
  { id: "c5", text: 'drawText(line 1, 8, 158, 400 13px)', target: EL.para1 },
  { id: "c6", text: 'drawText(line 2, 8, 174, 400 13px)', target: EL.para2 },
  { id: "c7", text: "drawRRect(8, 272, 116×30, r8, #fb923c)", target: EL.button, note: "button background" },
  { id: "c8", text: "strokeRRect(8, 272, 116×30, r8, 1px)", target: EL.button, note: "border after background" },
  { id: "c9", text: 'drawText("Get started", 24, 291)', target: EL.button, note: "content last" },
];

export function commandsVisible(i: number): number {
  if (i <= 5) return 0;
  const table: Record<number, number> = { 6: 2, 7: 3, 8: 4, 9: 5, 10: 7, 11: 9 };
  return table[i] ?? COMMANDS.length;
}

/* ------------------------------ tiles ----------------------------- */

export const TILE_COLS = 3;
export const TILE_ROWS = 4;
export const TILE_COUNT = TILE_COLS * TILE_ROWS;
export type TileState = "none" | "pending" | "queued" | "rastering" | "ready" | "uploaded";

/** Viewport covers roughly the top two tile rows (y < 170). */
export const VIEWPORT_ROWS = 2;

export function tileState(tile: number, i: number): TileState {
  if (i < 13) return "none";
  if (i === 13) return "pending";
  if (i === 14) return "queued";
  if (i === 15) return tile < 4 ? "rastering" : "queued";
  if (i === 16) return tile < 4 ? "ready" : tile < 8 ? "rastering" : "queued";
  if (i === 17) return tile < 8 ? "ready" : "rastering";
  if (i === 18) return "ready";
  if (i === 19) return tile < 6 ? "uploaded" : "ready";
  return "uploaded";
}

export function tileRegion(tile: number): Region {
  const col = tile % TILE_COLS;
  const row = Math.floor(tile / TILE_COLS);
  const w = PAGE_W / TILE_COLS;
  const h = PAGE_H / TILE_ROWS;
  return { x: col * w, y: row * h, w, h };
}

export function tileBuckets(i: number) {
  const buckets: Record<Exclude<TileState, "none">, string[]> = {
    pending: [],
    queued: [],
    rastering: [],
    ready: [],
    uploaded: [],
  };
  for (let t = 0; t < TILE_COUNT; t++) {
    const s = tileState(t, i);
    if (s !== "none") buckets[s].push(`tile-${t}`);
  }
  return buckets;
}

/** Which raster thread is chewing on which tile, per step. */
export function rasterThreads(i: number): (number | null)[] {
  if (i === 15) return [0, 1, 2, 3];
  if (i === 16) return [4, 5, 6, 7];
  if (i === 17) return [8, 9, 10, 11];
  return [null, null, null, null];
}

/* ------------------------------ steps ----------------------------- */

/** Drop keys whose value is `undefined` so the Inspector stays clean. */
const prune = (o: unknown): unknown => JSON.parse(JSON.stringify(o));

function inspectFor(i: number) {
  const phase = phaseFor(i);
  const nCmd = commandsVisible(i);
  return {
    phase,
    paintLayers: LAYERS.slice(0, layersVisible(i)).map((l) => ({ layer: l.name, reason: l.reason })),
    displayList: COMMANDS.slice(0, nCmd).map((c) => c.text),
    displayListLength: nCmd,
    tiles: i >= 13 ? tileBuckets(i) : undefined,
    rasterThreads:
      i >= 15 && i <= 17
        ? rasterThreads(i).map((t, k) => ({ thread: `raster-${k}`, tile: t === null ? "idle" : `tile-${t}` }))
        : undefined,
  };
}

export function paintSteps(): SimStep[] {
  const defs: [string, string, string[]?][] = [
    // --- layers ---
    [
      "Layout hands over geometry",
      "Layout gave every element an exact rectangle — but rectangles aren't pixels yet. Welcome to the paint phase, where geometry plus computed style becomes actual color. First decision: what gets painted together, and what gets painted separately.",
    ],
    [
      "Why not one big canvas?",
      "If the whole page were one bitmap, scrolling or animating anything would mean repainting everything, every frame. So the engine splits the page into paint layers — pieces that can change independently without dragging the rest along.",
    ],
    [
      "The Document layer",
      "Layer #1 is the Document layer: the default home for all ordinary content — text, backgrounds, borders. Most elements never leave it. Promotion to an own layer is the exception, not the rule.",
      ["doc"],
    ],
    [
      "Promotions",
      "Two elements earn their own layers: the hero image declares will-change: transform (author says 'this will animate — pre-pay the cost'), and the video gets one because decoded video frames arrive from the media pipeline and shouldn't force repaints.",
      ["hero", "video"],
    ],
    [
      "The layer list is set",
      "The sticky header is promoted too, so the compositor can hold it still while content scrolls beneath (I'm simplifying — engines promote sticky elements situationally). Four layers, each with a recorded reason. Every layer costs memory: width × height × 4 bytes.",
      ["header"],
    ],
    // --- record ---
    [
      "Recording, not drawing",
      "Here's the twist most people miss: paint doesn't produce pixels. It produces a display list — a compact, replayable recording of drawing commands. Real Blink records one list per paint chunk; I'll record the page as one list for clarity.",
    ],
    [
      "Clip, then background",
      "Recording begins. First a clipRect bounds everything to the layer, then the body background rectangle. Backgrounds always go down before anything that sits on them — paint order is bottom-up by design.",
    ],
    [
      "Header background",
      "Next, the header's background rectangle. Notice the strict ordering discipline: for each element it's background → border → contents, and elements themselves are visited in stacking order — the same order the stacking exhibit derives.",
    ],
    [
      "Header text",
      "Now drawText for the title. Text is the most expensive common command — glyph rasterization, subpixel positioning, anti-aliasing. Engines cache shaped glyph runs so re-recording text is cheap even when re-drawing isn't.",
    ],
    [
      "The hero image",
      "drawImage for the hero. The command just references the decoded image data — the display list stores a pointer, not pixels. That's what keeps display lists tiny: this whole page is ten commands, a few hundred bytes.",
    ],
    [
      "Body text",
      "Two more drawText commands for the paragraph. Watch each command's target flash on the page as it's recorded — the list is a faithful, ordered script for reproducing the page.",
    ],
    [
      "Button: background, then border",
      "The button records a rounded-rect fill and then its border stroke. Same element-level recipe again: background first, border second. If this button had an outline, it would paint after everything — outlines never affect layout and paint nearly last.",
    ],
    [
      "The list is complete",
      "Ten commands — the full page. Because it's a recording, the engine can replay it at any scale or offset, replay just a clipped region, or replay it on a different thread. That last trick is exactly what happens next.",
    ],
    // --- raster ---
    [
      "Divide into tiles",
      "Rasterization — actually running the commands to produce pixels — happens per tile, not per page. The layer is chopped into fixed-size tiles (256×256 in real Chromium; scaled down here). Tiles make work parallel, cacheable and prioritizable.",
    ],
    [
      "Priority: near the viewport",
      "Not all tiles matter equally. Tiles inside or near the viewport are queued first; offscreen tiles can wait or even raster at lower quality first. This is why fast scrolls sometimes flash unpainted checkerboard — you outran the raster queue.",
    ],
    [
      "Raster wave 1",
      "Four raster threads grab the four highest-priority tiles and replay the display list — clipped to each tile — into real bitmaps. Watch the scanlines fill. This is Skia executing drawRect, drawText, drawImage against actual memory.",
    ],
    [
      "Raster wave 2",
      "First wave done, threads immediately pull the next tiles from the priority queue. The main thread isn't involved at all — it recorded the list and moved on. Raster is embarrassingly parallel.",
    ],
    [
      "Raster wave 3",
      "Final wave: the offscreen tiles at the bottom of the page. If memory gets tight, the engine can throw these away and re-raster later — the display list makes pixels reproducible, so bitmaps are disposable caches.",
    ],
    // --- upload ---
    [
      "Pixels, meet the GPU",
      "All twelve tiles are rasterized bitmaps in system memory. But compositing happens on the GPU, and the GPU can only sample from its own memory. Time for the last hop: texture upload.",
    ],
    [
      "Uploading textures",
      "Tiles stream across the bus into GPU memory as textures. On many devices raster happens directly on the GPU ('GPU raster'), skipping this copy — but the mental model of 'tiles become textures' holds either way.",
    ],
    [
      "All textures resident",
      "Every tile now lives on the GPU shelf. Note what we built: not a screenshot, but a set of independently-updatable textures plus a display list that can regenerate any of them. That's a machine built for cheap change.",
    ],
    [
      "Ready for the compositor",
      "Paint is done: layers decided, commands recorded, tiles rasterized, textures uploaded. The compositor can now assemble frames — scrolling, fading and transforming these textures — without asking the main thread to repaint anything. That story is next door in the Compositor exhibit.",
    ],
  ];
  return defs.map(([title, narration, highlight], i) => ({
    id: `pnt-${i}`,
    title,
    narration,
    inspect: prune(inspectFor(i)),
    highlight,
  }));
}

export const PAINT_SOURCES: SourceSample[] = [
  {
    title: "page.html",
    language: "html",
    code: `<body>
  <header><h1>Nebula</h1></header>
  <img id="hero" src="hero.webp" alt="" />
  <p>Ship interfaces at the speed of thought.
     Paint once, composite forever.</p>
  <video src="demo.mp4" autoplay muted></video>
  <button>Get started</button>
</body>`,
  },
  {
    title: "styles.css",
    language: "css",
    code: `header { position: sticky; top: 0; background: #1e293b; }
#hero  { will-change: transform; }   /* → own paint layer */
button {
  background: #fb923c;
  border: 1px solid #fdba74;
  border-radius: 8px;                /* rounded rect command */
}`,
  },
];
