import type { SimStep, SourceSample } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Shared model types. Every frame is a pure function of step index,  */
/* so rewinding the player always reproduces the exact same picture.  */
/* ------------------------------------------------------------------ */

export type ScenarioId = "block" | "flex" | "grid" | "position" | "stacking";

export const SCENARIOS: { id: ScenarioId; label: string }[] = [
  { id: "block", label: "Block flow" },
  { id: "flex", label: "Flexbox" },
  { id: "grid", label: "Grid" },
  { id: "position", label: "Positioning" },
  { id: "stacking", label: "Stacking (3D)" },
];

/** Drop keys whose value is `undefined` so the Inspector stays clean. */
export const prune = (o: unknown): unknown => JSON.parse(JSON.stringify(o));

export interface VizBox {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  ghost?: boolean;
  note?: string;
  dim?: boolean;
}

/* ------------------------------------------------------------------ */
/* BLOCK FLOW                                                          */
/* Container 360px wide. A: h56 mb24 · B: h72 mt16 · C: h48 mt12.      */
/* After collapse: yA=0, yB=80, yC=164, container height 212.          */
/* ------------------------------------------------------------------ */

export interface BlockFrame {
  boxes: VizBox[];
  strips: { id: string; y: number; h: number; label: string; color: string }[];
  containerH: number | null; // null → "auto" (dashed bottom edge)
  sweep?: { y: number; label: string };
  showDims: boolean;
}

const CW = 360;
const GREEN = "#34d399";
const SKY = "#38bdf8";
const VIOLET = "#a78bfa";
const AMBER = "#fbbf24";

export function blockFrame(i: number): BlockFrame {
  const A = (w: number): VizBox => ({ id: "a", label: "div#a", x: 0, y: 0, w, h: 56, color: GREEN });
  const B = (y: number): VizBox => ({ id: "b", label: "div#b", x: 0, y, w: CW, h: 72, color: SKY });
  const C = (w: number): VizBox => ({ id: "c", label: "div#c", x: 0, y: 164, w, h: 48, color: VIOLET });

  const stripA = { id: "ma", y: 56, h: 24, label: "margin-bottom: 24px", color: GREEN };
  const stripB = { id: "mb", y: 80, h: 16, label: "margin-top: 16px", color: SKY };
  const merged = { id: "mm", y: 56, h: 24, label: "collapsed → max(24, 16) = 24px", color: AMBER };

  switch (i) {
    case 0:
      return { boxes: [], strips: [], containerH: null, showDims: false };
    case 1:
      return { boxes: [{ ...A(180), note: "shrink? no — block boxes don't" }], strips: [], containerH: null, showDims: false };
    case 2:
      return { boxes: [{ ...A(CW), note: "width: auto → 360px" }], strips: [], containerH: null, showDims: false };
    case 3:
      return { boxes: [A(CW), B(96)], strips: [stripA, stripB], containerH: null, showDims: false };
    case 4:
      return { boxes: [A(CW), B(96)], strips: [stripA, stripB], containerH: null, showDims: false };
    case 5:
      return { boxes: [A(CW), B(80)], strips: [merged], containerH: null, showDims: false };
    case 6:
      return { boxes: [A(CW), B(80), C(140)], strips: [merged], containerH: null, showDims: false };
    case 7:
      return { boxes: [A(CW), B(80), { ...C(CW), note: "width: auto → 360px" }], strips: [merged], containerH: null, showDims: false };
    case 8:
      return { boxes: [A(CW), B(80), C(CW)], strips: [merged], containerH: 212, showDims: false };
    case 9:
      return { boxes: [A(CW), B(80), C(CW)], strips: [merged], containerH: 212, sweep: { y: 0, label: "enter body — resolve width" }, showDims: false };
    case 10:
      return { boxes: [A(CW), B(80), C(CW)], strips: [merged], containerH: 212, sweep: { y: 110, label: "recurse: lay out #a, #b…" }, showDims: false };
    case 11:
      return { boxes: [A(CW), B(80), C(CW)], strips: [merged], containerH: 212, sweep: { y: 212, label: "heights bubble back up" }, showDims: true };
    default:
      return { boxes: [A(CW), B(80), C(CW)], strips: [merged], containerH: 212, showDims: true };
  }
}

function blockInspect(i: number) {
  const f = blockFrame(i);
  return {
    containingBlock: { width: CW, height: f.containerH ?? "auto (from content)" },
    boxTree: f.boxes
      .filter((b) => !b.ghost)
      .map((b) => ({
        box: b.label,
        x: b.x,
        y: b.y,
        width: b.w,
        height: b.h,
        margins:
          b.id === "a"
            ? { top: 0, right: 0, bottom: 24, left: 0 }
            : b.id === "b"
              ? { top: 16, right: 0, bottom: 0, left: 0 }
              : { top: 12, right: 0, bottom: 0, left: 0 },
      })),
    marginCollapse:
      i >= 3
        ? {
            between: ["div#a", "div#b"],
            adjoining: ["24px (a bottom)", "16px (b top)"],
            resolved: i >= 5 ? "max(24, 16) = 24px" : "not yet collapsed",
          }
        : undefined,
  };
}

export function blockSteps(): SimStep[] {
  const n: [string, string][] = [
    ["The containing block", "Every layout starts from a containing block. This one is 360 pixels wide and its height is auto — it doesn't know how tall it is yet, because block containers get their height from their children. Layout is the phase that turns computed styles into exact geometry."],
    ["A box arrives", "Box #a enters the flow. Its content would only need about 180px, but block-level boxes don't shrink-wrap. Watch what width: auto really means in block flow."],
    ["width: auto fills", "For a block box, width: auto resolves to the containing block's width minus its own margins, borders and padding. So #a stretches to the full 360px — no measurement of content required. That's why block layout of widths is cheap: it's top-down arithmetic."],
    ["Margins meet", "Box #b flows in below #a. #a carries margin-bottom: 24px and #b carries margin-top: 16px. Right now I'm drawing them as two separate strips — 40px of space in total. But that's not what CSS does."],
    ["Two adjoining margins", "These vertical margins are adjoining: nothing separates them — no border, no padding, no line box. The spec says adjoining vertical margins in the same block formatting context must collapse into one."],
    ["Margins collapse", "Collapse! The two strips merge into a single margin of max(24, 16) = 24px, and #b slides up by 16px. This is why stacking paragraphs with both margin-top and margin-bottom doesn't double the gaps."],
    ["One more box", "Box #c arrives with a 12px top margin. It only has one margin at that boundary, so nothing collapses here. Its content is narrow — but again, it's a block box…"],
    ["Auto again", "…so width: auto stretches #c to 360px too. Notice the pattern: widths flow down from the parent, and we haven't needed to look inside any box to compute them."],
    ["Height resolves", "Now heights flow the other way — bottom-up. The container's height: auto is the distance from its top content edge to the bottom of its last in-flow child: 56 + 24 + 72 + 12 + 48 = 212px. The dashed edge becomes solid."],
    ["The layout pass", "Let's replay that as the engine sees it. Layout is a recursive tree walk: enter a box, resolve its width from the parent (top-down), then recurse into children."],
    ["Recursing down", "The sweep descends through #a, then #b, then #c, positioning each at the current flow cursor and collapsing margins as it goes. Real engines (like Blink's LayoutNG) do exactly this walk, passing down a constraint space and getting back a fragment."],
    ["Heights bubble up", "On the way back out of the recursion, each child reports its final height, and the parent sums them to resolve its own auto height. Widths down, heights up — that's the fundamental data flow of block layout."],
    ["Geometry, done", "Layout is complete: every box now has an exact {x, y, width, height}. Open the Inspect tab to read the final box tree — these are the numbers paint will consume next. Try the other scenarios in the picker above."],
  ];
  return n.map(([title, narration], i) => ({
    id: `blk-${i}`,
    title,
    narration,
    inspect: prune(blockInspect(i)),
    highlight: i === 5 ? ["b"] : i === 2 ? ["a"] : i === 7 ? ["c"] : undefined,
  }));
}

/* ------------------------------------------------------------------ */
/* FLEXBOX                                                             */
/* Container 360×96, gap 8. Items: A basis 100 h48 · B basis 120 h64 · */
/* C basis 80 h40. flex-grow: A=1, B=slider (default 2), C=1.          */
/* ------------------------------------------------------------------ */

export interface FlexItem {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  badge?: string;
  color: string;
}

export interface FlexFrame {
  containerW: number;
  containerH: number;
  items: FlexItem[];
  free?: { x: number; w: number; label: string; negative?: boolean };
  mathLabel?: string;
  sweep?: { x: number; label: string };
  showSlider: boolean;
  containerLabel: string;
}

const FLEX_BASIS = { a: 100, b: 120, c: 80 };
const FLEX_H = { a: 48, b: 64, c: 40 };
const GAP = 8;
const FLEX_COLORS = { a: GREEN, b: SKY, c: VIOLET };

export function flexMath(growB: number) {
  const sum = FLEX_BASIS.a + FLEX_BASIS.b + FLEX_BASIS.c; // 300
  const free = 360 - 2 * GAP - sum; // 44
  const totalGrow = 1 + growB + 1;
  const share = totalGrow > 0 ? free / totalGrow : 0;
  const grown = {
    a: FLEX_BASIS.a + share * 1,
    b: FLEX_BASIS.b + share * growB,
    c: FLEX_BASIS.c + share * 1,
  };
  // Shrink case: container 280, deficit scaled by (basis × shrink=1).
  const deficit = sum + 2 * GAP - 280; // 36
  const shrunk = {
    a: FLEX_BASIS.a - (deficit * FLEX_BASIS.a) / sum,
    b: FLEX_BASIS.b - (deficit * FLEX_BASIS.b) / sum,
    c: FLEX_BASIS.c - (deficit * FLEX_BASIS.c) / sum,
  };
  return { free, totalGrow, share, grown, deficit, shrunk };
}

function flexRow(widths: { a: number; b: number; c: number }, heights = FLEX_H, ys?: { a: number; b: number; c: number }, xs?: { a: number; b: number; c: number }): FlexItem[] {
  const xA = xs?.a ?? 0;
  const xB = xs?.b ?? xA + widths.a + GAP;
  const xC = xs?.c ?? xB + widths.b + GAP;
  return [
    { id: "fa", label: "A", x: xA, y: ys?.a ?? 0, w: widths.a, h: heights.a, color: FLEX_COLORS.a },
    { id: "fb", label: "B", x: xB, y: ys?.b ?? 0, w: widths.b, h: heights.b, color: FLEX_COLORS.b },
    { id: "fc", label: "C", x: xC, y: ys?.c ?? 0, w: widths.c, h: heights.c, color: FLEX_COLORS.c },
  ];
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export function flexFrame(i: number, growB: number): FlexFrame {
  const m = flexMath(growB);
  const basisEnd = FLEX_BASIS.a + FLEX_BASIS.b + FLEX_BASIS.c + 2 * GAP; // 316
  const base: FlexFrame = {
    containerW: 360,
    containerH: 96,
    items: flexRow(FLEX_BASIS),
    showSlider: false,
    containerLabel: "display: flex · width: 360px · gap: 8px",
  };
  const withBadges = (items: FlexItem[], badges: [string, string, string]) =>
    items.map((it, k) => ({ ...it, badge: badges[k] }));

  switch (i) {
    case 0:
      return { ...base, items: [] };
    case 1:
      return base;
    case 2:
      return { ...base, free: { x: basisEnd, w: 360 - basisEnd, label: `free space = 360 − 16 − 300 = ${m.free}px` } };
    case 3:
      return {
        ...base,
        items: withBadges(base.items, ["grow 1", `grow ${growB}`, "grow 1"]),
        free: { x: basisEnd, w: 360 - basisEnd, label: `${m.free}px to distribute · Σgrow = ${m.totalGrow}` },
      };
    case 4:
      return {
        ...base,
        items: withBadges(flexRow(m.grown), [`+${r1(m.share)}`, `+${r1(m.share * growB)}`, `+${r1(m.share)}`]),
        mathLabel: `each grow unit = ${m.free} ÷ ${m.totalGrow} = ${r1(m.share)}px`,
        showSlider: true,
      };
    case 5:
      return {
        ...base,
        items: withBadges(flexRow(m.grown), [`${r1(m.grown.a)}px`, `${r1(m.grown.b)}px`, `${r1(m.grown.c)}px`]),
        showSlider: true,
      };
    case 6:
      return {
        ...base,
        containerW: 280,
        containerLabel: "display: flex · width: 280px · gap: 8px",
        items: flexRow(FLEX_BASIS),
        free: { x: 280, w: basisEnd - 280, label: `deficit = 280 − 316 = −${m.deficit}px`, negative: true },
      };
    case 7:
      return {
        ...base,
        containerW: 280,
        containerLabel: "display: flex · width: 280px · gap: 8px",
        items: withBadges(flexRow(FLEX_BASIS), ["shrink 1 × 100", "shrink 1 × 120", "shrink 1 × 80"]),
        free: { x: 280, w: basisEnd - 280, label: "shrink is weighted by basis", negative: true },
      };
    case 8:
      return {
        ...base,
        containerW: 280,
        containerLabel: "display: flex · width: 280px · gap: 8px",
        items: withBadges(flexRow(m.shrunk), [`−${r1((m.deficit * FLEX_BASIS.a) / 300)}`, `−${r1((m.deficit * FLEX_BASIS.b) / 300)}`, `−${r1((m.deficit * FLEX_BASIS.c) / 300)}`]),
        mathLabel: "each loses deficit × (basis ÷ Σbasis)",
      };
    case 9:
      return {
        ...base,
        items: flexRow(m.grown, { a: 96, b: 96, c: 96 }),
        containerLabel: "align-items: stretch (the default)",
      };
    case 10:
      return {
        ...base,
        items: flexRow(m.grown, FLEX_H, { a: (96 - 48) / 2, b: (96 - 64) / 2, c: (96 - 40) / 2 }),
        containerLabel: "align-items: center",
      };
    case 11:
      return {
        ...base,
        items: flexRow(FLEX_BASIS, FLEX_H, { a: (96 - 48) / 2, b: (96 - 64) / 2, c: (96 - 40) / 2 }, { a: 0, b: (360 - FLEX_BASIS.b) / 2, c: 360 - FLEX_BASIS.c }),
        containerLabel: "flex-grow: 0 · justify-content: space-between",
      };
    case 12:
      return {
        ...base,
        items: flexRow(m.grown, FLEX_H, { a: (96 - 48) / 2, b: (96 - 64) / 2, c: (96 - 40) / 2 }),
        sweep: { x: 180, label: "pass 1: measure → pass 2: place" },
        containerLabel: "align-items: center",
      };
    default:
      return {
        ...base,
        items: flexRow(m.grown, FLEX_H, { a: (96 - 48) / 2, b: (96 - 64) / 2, c: (96 - 40) / 2 }),
        showSlider: true,
        containerLabel: "align-items: center",
      };
  }
}

function flexInspect(i: number, growB: number) {
  const m = flexMath(growB);
  const f = flexFrame(i, growB);
  return {
    container: { width: f.containerW, height: f.containerH, gap: GAP, display: "flex" },
    items: f.items.map((it) => ({
      item: it.label,
      x: r1(it.x),
      y: r1(it.y),
      width: r1(it.w),
      height: r1(it.h),
      flexBasis: FLEX_BASIS[it.label.toLowerCase() as "a" | "b" | "c"],
    })),
    freeSpaceMath:
      i >= 2
        ? {
            available: `${f.containerW} − gaps(16) = ${f.containerW - 16}`,
            sumOfBases: 300,
            freeSpace: f.containerW === 360 ? m.free : -m.deficit,
            growFactors: { A: 1, B: growB, C: 1 },
            perGrowUnit: f.containerW === 360 ? `${m.free} ÷ ${m.totalGrow} = ${r1(m.share)}px` : "n/a (negative free space → shrink)",
            resolved:
              f.containerW === 360
                ? { A: r1(m.grown.a), B: r1(m.grown.b), C: r1(m.grown.c) }
                : { A: r1(m.shrunk.a), B: r1(m.shrunk.b), C: r1(m.shrunk.c) },
          }
        : undefined,
  };
}

export function flexSteps(growB: number): SimStep[] {
  const m = flexMath(growB);
  const n: [string, string][] = [
    ["A flex formatting context", "display: flex creates a flex formatting context. Unlike block flow, the container and its items now negotiate sizes: the flex algorithm is a small constraint solver that runs along the main axis. Let's watch it work."],
    ["Step 1: hypothetical sizes", "First, every item gets its hypothetical main size — its flex-basis (here explicit: 100, 120 and 80px). No growing or shrinking yet; the items just line up at their natural sizes with 8px gaps."],
    ["Step 2: free space", `Now the container measures the leftover: 360px minus 16px of gaps minus 300px of bases leaves ${m.free}px of free space. Positive free space means the grow phase runs; negative would mean shrink.`],
    ["Step 3: grow factors", `Each item declares how much of the free space it wants: A has flex-grow: 1, B has flex-grow: ${growB}, C has flex-grow: 1. The factors sum to ${m.totalGrow}. Drag the slider on the stage to change B's factor — every number downstream recomputes.`],
    ["Step 4: distribute", `Free space is dealt out proportionally: each grow unit is worth ${m.free} ÷ ${m.totalGrow} ≈ ${r1(m.share)}px. A gains ${r1(m.share)}px, B gains ${r1(m.share * growB)}px, C gains ${r1(m.share)}px. The items expand to their final main sizes.`],
    ["Main sizes resolved", `Final widths: A ${r1(m.grown.a)}px, B ${r1(m.grown.b)}px, C ${r1(m.grown.c)}px — exactly filling 360px. This is why flex-grow values are ratios, not pixels: they describe shares of whatever space happens to be free.`],
    ["Now shrink: overflow", "I've narrowed the container to 280px. The bases plus gaps need 316px, so free space is −36px. The items overflow — unless the shrink phase runs. All items have the default flex-shrink: 1."],
    ["Shrink is weighted", "Here's the subtle part: shrink is weighted by flex-shrink × flex-basis. Bigger items give up more pixels, so proportions degrade gracefully instead of small items vanishing first. B (basis 120) will lose the most."],
    ["Deficit distributed", "Each item loses deficit × (its basis ÷ sum of bases): A gives up 12px, B 14.4px, C 9.6px. Note this is genuinely different math from grow — a common interview trap!"],
    ["Cross axis: stretch", "Back to 360px. The cross axis is resolved separately. The default align-items: stretch inflates each item's auto height to fill the 96px line. This is why flex children so often 'magically' become equal height."],
    ["align-items: center", "Switch to align-items: center and items return to their natural heights, centered on the line's cross axis. Cross-axis alignment moves items; it never changes the main-size math we just did."],
    ["justify-content", "If items don't grow (flex-grow: 0), free space survives to the justification step: justify-content: space-between pushes it into the gaps between items. Grow consumes free space first — that's why justify-content appears to 'do nothing' when items grow."],
    ["The layout pass", "As a tree walk: the engine measures each item's contribution (pass 1), runs the line-solving math you just saw, then lays out each item at its resolved size (pass 2). Flex can require laying out a child twice — once to measure, once final — which is why deeply nested flex can get expensive."],
    ["Flexbox, solved", `The whole algorithm: bases → free space → grow/shrink → cross-axis → justify. Open Inspect for the full free-space arithmetic with B's grow factor at ${growB}. Try dragging the slider and stepping back through — the math replays with your value.`],
  ];
  return n.map(([title, narration], i) => ({
    id: `flx-${i}`,
    title,
    narration,
    inspect: prune(flexInspect(i, growB)),
    highlight: i === 4 || i === 5 ? ["fb"] : undefined,
  }));
}

/* ------------------------------------------------------------------ */
/* GRID                                                                */
/* Container 360, cols 80px 1fr 2fr (gap 8 → fr leftover 264: 88/176), */
/* rows 64 & 72 (gap 8) → height 144.                                  */
/* ------------------------------------------------------------------ */

export interface GridItem {
  id: string;
  label: string;
  col: number; // 1-based line
  row: number;
  colSpan: number;
  rowSpan: number;
  center?: boolean;
  color: string;
}

export interface GridFrame {
  cols: number[]; // resolved widths
  rows: number[];
  showLines: boolean;
  shadeCol?: number; // 0-based track index to emphasize
  items: GridItem[];
  frMath?: string;
  note?: string;
}

const GRID_COLS = [80, 88, 176];
const GRID_ROWS = [64, 72];

export function gridFrame(i: number): GridFrame {
  const items: GridItem[] = [
    { id: "g1", label: "logo", col: 1, row: 1, colSpan: 1, rowSpan: 1, color: GREEN },
    { id: "g2", label: "search", col: 2, row: 1, colSpan: 1, rowSpan: 1, color: SKY },
    { id: "g3", label: "avatar", col: 3, row: 1, colSpan: 1, rowSpan: 1, color: VIOLET },
    { id: "g4", label: "nav", col: 1, row: 2, colSpan: 1, rowSpan: 1, color: AMBER },
    { id: "g5", label: "feature", col: 2, row: 2, colSpan: 1, rowSpan: 1, color: "#f472b6" },
  ];
  const placed = (n: number, span = false, centered = false) =>
    items.slice(0, n).map((it) => ({
      ...it,
      colSpan: span && it.id === "g5" ? 2 : it.colSpan,
      center: centered && it.id === "g3" ? true : undefined,
    }));

  switch (i) {
    case 0:
      return { cols: [0, 0, 0], rows: [], showLines: false, items: [], note: "display: grid" };
    case 1:
      return { cols: [0, 0, 0], rows: [], showLines: false, items: [], note: "grid-template-columns: 80px 1fr 2fr" };
    case 2:
      return { cols: [80, 0, 0], rows: [], showLines: false, shadeCol: 0, items: [], note: "fixed track first: 80px" };
    case 3:
      return { cols: GRID_COLS, rows: [], showLines: false, items: [], frMath: "leftover 360 − 80 − 16 = 264px → 1fr = 88px, 2fr = 176px" };
    case 4:
      return { cols: GRID_COLS, rows: GRID_ROWS, showLines: false, items: [], note: "rows sized from content (auto)" };
    case 5:
      return { cols: GRID_COLS, rows: GRID_ROWS, showLines: true, items: [], note: "grid lines get numbers" };
    case 6:
      return { cols: GRID_COLS, rows: GRID_ROWS, showLines: true, items: placed(3) };
    case 7:
      return { cols: GRID_COLS, rows: GRID_ROWS, showLines: true, items: placed(5) };
    case 8:
      return { cols: GRID_COLS, rows: GRID_ROWS, showLines: true, items: placed(5, true), note: "feature { grid-column: 2 / 4 }" };
    case 9:
      return { cols: GRID_COLS, rows: GRID_ROWS, showLines: true, items: placed(5, true, true), note: "avatar { justify-self: center; align-self: center }" };
    case 10:
      return { cols: GRID_COLS, rows: GRID_ROWS, showLines: true, items: placed(5, true, true), note: "tracks → placement → alignment" };
    default:
      return { cols: GRID_COLS, rows: GRID_ROWS, showLines: true, items: placed(5, true, true) };
  }
}

function gridInspect(i: number) {
  const f = gridFrame(i);
  const colX = [0, 80 + GAP, 80 + GAP + 88 + GAP];
  const rowY = [0, 64 + GAP];
  return {
    template: { columns: "80px 1fr 2fr", rows: "auto auto", gap: GAP },
    resolvedTracks: {
      columns: f.cols.map((w, k) => ({ track: k + 1, width: w || "unresolved" })),
      rows: f.rows.map((h, k) => ({ track: k + 1, height: h })),
    },
    frResolution: i >= 3 ? { leftover: "360 − 80 (fixed) − 16 (gaps) = 264", frUnit: "264 ÷ 3fr = 88px", "1fr": 88, "2fr": 176 } : undefined,
    placedItems: f.items.map((it) => ({
      item: it.label,
      gridArea: `${it.row} / ${it.col} / ${it.row + it.rowSpan} / ${it.col + it.colSpan}`,
      x: colX[it.col - 1],
      y: rowY[it.row - 1],
      width: it.colSpan === 2 ? f.cols[it.col - 1] + GAP + f.cols[it.col] : f.cols[it.col - 1],
      height: f.rows[it.row - 1],
    })),
  };
}

export function gridSteps(): SimStep[] {
  const n: [string, string][] = [
    ["A grid container", "display: grid flips the mental model: instead of items negotiating in a line, the container defines a two-dimensional track structure first, and items are placed into it. Tracks come before content."],
    ["Parsing the template", "grid-template-columns: 80px 1fr 2fr declares three column tracks: one fixed, two flexible. The fr unit isn't a length — it's a share of whatever space remains after the fixed pieces are taken."],
    ["Fixed tracks claim space", "The engine resolves definite sizes first. The 80px track takes its 80 pixels off the top, and the two 8px gaps are reserved too. Only then do we know how much is genuinely 'left over'."],
    ["fr units resolve", "Leftover = 360 − 80 − 16 = 264px, split across 3 fr shares: 1fr = 88px, 2fr = 176px. Watch the flexible tracks expand to their resolved widths. fr math is that simple — after the fixed stuff is subtracted."],
    ["Row tracks", "Rows here are auto-sized: each row becomes as tall as its tallest occupant needs (64px and 72px once content lands). Grid does column sizing and row sizing as separate passes — columns first for horizontal writing modes."],
    ["Grid lines", "The tracks create numbered grid lines: 1 to 4 across, 1 to 3 down. Placement speaks in lines, not cells — that's why a 3-column grid has 4 column lines, and why grid-column: 2 / 4 means 'from line 2 to line 4'."],
    ["Auto-placement", "Items without explicit positions auto-flow into the grid, filling cells left-to-right, top-to-bottom: logo → (1,1), search → (1,2), avatar → (1,3). The auto-placement cursor marches through empty cells in order."],
    ["Second row fills", "nav and feature flow into row 2. So far every item occupies exactly one cell. But explicit placement can override the cursor entirely…"],
    ["Spanning", "feature gets grid-column: 2 / 4 — from line 2 to line 4 — so it spans two tracks plus the gap between them: 88 + 8 + 176 = 272px wide. Spanning items also participate in auto track sizing, which is where grid's sizing algorithm gets genuinely hairy."],
    ["Alignment inside a cell", "A cell is a containing area, not a straitjacket: justify-self / align-self align the item within its cell. avatar centers both ways. Same alignment vocabulary as flexbox, applied per-cell."],
    ["The algorithm, in order", "Recap of the pipeline: 1) resolve track sizes (fixed → content-based → fr), 2) place items (explicit first, then auto-flow), 3) align tracks and items. Each phase feeds the next — that ordering is straight from the CSS Grid spec."],
    ["Grid, resolved", "Every item now has a definite {x, y, width, height} derived from track geometry — open Inspect to see the resolved tracks and each item's grid area and pixel rectangle."],
  ];
  return n.map(([title, narration], i) => ({
    id: `grd-${i}`,
    title,
    narration,
    inspect: prune(gridInspect(i)),
    highlight: i === 8 ? ["g5"] : i === 9 ? ["g3"] : undefined,
  }));
}

/* ------------------------------------------------------------------ */
/* POSITIONING                                                         */
/* Viewport 320×240 over content 320×420. Boxes h44, gap 8, pad 12.    */
/* ------------------------------------------------------------------ */

export interface PositionFrame {
  phase: "flow" | "sticky";
  scrollY: number;
  boxes: VizBox[]; // content coordinates
  fixedBox?: VizBox; // viewport coordinates
  outlineContainer?: boolean;
  stickyY?: number; // viewport coordinate of sticky header
  stickyState?: "flowing" | "stuck" | "released";
  note?: string;
}

const PB = (id: string, label: string, y: number, color: string, extra?: Partial<VizBox>): VizBox => ({
  id,
  label,
  x: 12,
  y,
  w: 296,
  h: 44,
  color,
  ...extra,
});

export function positionFrame(i: number): PositionFrame {
  const flowBoxes = (opts: { bRel?: boolean; bGone?: boolean; siblingsUp?: boolean; ghost?: boolean }): VizBox[] => {
    const ys = opts.siblingsUp ? { c: 64, d: 116 } : { c: 116, d: 168 };
    const out: VizBox[] = [PB("pa", "A · static", 12, GREEN)];
    if (opts.ghost) out.push(PB("pg", "B (original spot)", 64, SKY, { ghost: true }));
    if (!opts.bGone) {
      out.push(
        opts.bRel
          ? PB("pb", "B · relative", 64 + 16, SKY, { x: 12 + 24, note: "top:16 left:24" })
          : PB("pb", "B · static", 64, SKY),
      );
    }
    out.push(PB("pc", "C · static", ys.c, VIOLET), PB("pd", "D · static", ys.d, AMBER));
    return out;
  };
  const absB: VizBox = { id: "pb", label: "B · absolute", x: 320 - 12 - 130, y: 12, w: 130, h: 44, color: SKY, note: "top:12 right:12" };
  const fixB: VizBox = { id: "pb", label: "B · fixed", x: 320 - 12 - 130, y: 240 - 12 - 44, w: 130, h: 44, color: SKY, note: "bottom:12 right:12" };

  // Sticky phase geometry: section spans y150..360 in content space, header h32.
  const stickyAt = (s: number) => Math.min(Math.max(150 - s, 0), 360 - s - 32);
  const stickyBoxes: VizBox[] = [
    PB("s1", "intro section", 12, "#64748b", { h: 126 }),
    PB("s2", "section body", 190, VIOLET, { h: 162 }),
    PB("s3", "next section", 372, "#64748b", { h: 120 }),
  ];

  switch (i) {
    case 0:
      return { phase: "flow", scrollY: 0, boxes: flowBoxes({}) };
    case 1:
      return { phase: "flow", scrollY: 0, boxes: flowBoxes({ bRel: true, ghost: true }) };
    case 2:
      return { phase: "flow", scrollY: 0, boxes: flowBoxes({ bRel: true, ghost: true }), note: "C and D have not moved" };
    case 3:
      return { phase: "flow", scrollY: 0, boxes: [...flowBoxes({ bGone: true }), absB] };
    case 4:
      return { phase: "flow", scrollY: 0, boxes: [...flowBoxes({ bGone: true, siblingsUp: true }), absB], note: "siblings re-flow upward" };
    case 5:
      return { phase: "flow", scrollY: 0, boxes: [...flowBoxes({ bGone: true, siblingsUp: true }), absB], outlineContainer: true };
    case 6:
      return { phase: "flow", scrollY: 0, boxes: flowBoxes({ bGone: true, siblingsUp: true }), fixedBox: fixB };
    case 7:
      return { phase: "flow", scrollY: 60, boxes: flowBoxes({ bGone: true, siblingsUp: true }), fixedBox: fixB, note: "scrollY = 60" };
    case 8:
      return { phase: "flow", scrollY: 130, boxes: flowBoxes({ bGone: true, siblingsUp: true }), fixedBox: fixB, note: "scrollY = 130" };
    case 9:
      return { phase: "sticky", scrollY: 0, boxes: stickyBoxes, stickyY: stickyAt(0), stickyState: "flowing" };
    case 10:
      return { phase: "sticky", scrollY: 100, boxes: stickyBoxes, stickyY: stickyAt(100), stickyState: "flowing", note: "scrollY = 100" };
    case 11:
      return { phase: "sticky", scrollY: 200, boxes: stickyBoxes, stickyY: stickyAt(200), stickyState: "stuck", note: "scrollY = 200 · stuck at top: 0" };
    case 12:
      return { phase: "sticky", scrollY: 340, boxes: stickyBoxes, stickyY: stickyAt(340), stickyState: "released", note: "scrollY = 340 · pushed out by its section" };
    default:
      return { phase: "sticky", scrollY: 200, boxes: stickyBoxes, stickyY: stickyAt(200), stickyState: "stuck" };
  }
}

function positionInspect(i: number) {
  const f = positionFrame(i);
  return {
    scrollY: f.scrollY,
    phase: f.phase,
    boxes: f.boxes
      .filter((b) => !b.ghost)
      .map((b) => ({ box: b.label, x: b.x, y: b.y, width: b.w, height: b.h, inFlow: !b.note })),
    fixed: f.fixedBox ? { box: f.fixedBox.label, viewportX: f.fixedBox.x, viewportY: f.fixedBox.y, containingBlock: "viewport" } : undefined,
    sticky:
      f.stickyY !== undefined
        ? { state: f.stickyState, viewportY: Math.round(f.stickyY), formula: "clamp(0, naturalY − scrollY, sectionBottom − scrollY − height)" }
        : undefined,
  };
}

export function positionSteps(): SimStep[] {
  const n: [string, string][] = [
    ["Normal flow", "Four boxes in normal flow — all position: static. Each one's position comes purely from the flow algorithm we saw in block layout. 'Static' really means 'I have no opinion; put me where flow puts me'."],
    ["position: relative", "B becomes position: relative with top: 16 and left: 24. It shifts visually — but look at the ghost: relative positioning is applied after layout, as a pure visual offset. The box's slot in the flow is untouched."],
    ["Flow is preserved", "Proof: C and D haven't moved a pixel. They still lay out as if B were in its original spot. This is exactly why relative offsets never cause siblings to re-flow — and why relpositioned elements can overlap their neighbors."],
    ["position: absolute", "Now B goes position: absolute with top: 12 and right: 12. It's removed from the flow entirely and re-anchored to its containing block. Its auto width also changes meaning: it now shrink-wraps its content instead of filling."],
    ["Siblings re-flow", "Because B left the flow, C and D genuinely re-flow upward to close the gap — this is a real layout change, unlike the relative case. Absolutely positioned boxes are invisible to their former siblings."],
    ["The containing block", "Where do top/right measure from? The nearest ancestor with position other than static — here, the outlined container (position: relative). No positioned ancestor? Then it's the initial containing block. Forgetting this is the #1 absolute-positioning bug."],
    ["position: fixed", "position: fixed anchors B to the viewport itself (strictly: usually the viewport — an ancestor with a transform or filter hijacks it, a classic gotcha). B pins to the bottom-right corner of the screen."],
    ["Scrolling under fixed", "I'm simulating a scroll: the page content translates up by 60px, but B doesn't budge — its containing block is the viewport, and the viewport isn't going anywhere."],
    ["Still pinned", "More scrolling, same story. Fixed elements don't even need layout on scroll — compositors typically keep them on their own layer and simply don't move it. That's the compositor exhibit's territory."],
    ["position: sticky", "New scene for sticky — the hybrid. The purple section contains a sticky header (top: 0). At scrollY 0 it sits at its natural in-flow position, acting exactly like a static box."],
    ["Approaching the edge", "As we scroll, the header travels up with the flow — it's still just a normal box. Sticky only activates when the box would cross its threshold (top: 0 means 'the moment my top edge would leave the viewport')."],
    ["Stuck", "There it is: the header hits top: 0 and sticks, while its section's content keeps scrolling underneath. Crucially, its layout slot in the flow still exists — sticky never causes siblings to re-flow. It's a scroll-time visual clamp."],
    ["Released", "And the second half of the contract: a sticky box can never escape its containing block. When the section's bottom edge reaches it, the header is pushed out of view along with its section. clamp(0, naturalY − scroll, sectionEnd − scroll − height) — that's the whole behavior."],
    ["Four schemes, one system", "Recap: relative = post-layout offset (flow untouched) · absolute = out of flow, anchored to nearest positioned ancestor · fixed = anchored to the viewport · sticky = in flow, clamped at scroll time. Check Inspect for each box's geometry and containing block."],
  ];
  return n.map(([title, narration], i) => ({
    id: `pos-${i}`,
    title,
    narration,
    inspect: prune(positionInspect(i)),
    highlight: i >= 1 && i <= 8 ? ["pb"] : i >= 9 && i <= 12 ? ["sticky"] : undefined,
  }));
}

/* ------------------------------------------------------------------ */
/* STACKING CONTEXTS (3D)                                              */
/* ------------------------------------------------------------------ */

export interface Slab {
  id: string;
  label: string;
  sub?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  color: string;
  highlighted?: boolean;
  dimmed?: boolean;
  paintOrder?: number;
}

export interface StackFrame {
  slabs: Slab[];
  grouped?: boolean; // draw the card+badge grouping bracket
  note?: string;
}

const SLAB_BASE: Omit<Slab, "z">[] = [
  { id: "page", label: "body", sub: "root", x: 0, y: 0, w: 6.2, h: 4.0, color: "#475569" },
  { id: "content", label: "main", sub: "z: auto", x: -1.55, y: -0.55, w: 2.7, h: 2.3, color: "#34d399" },
  { id: "card", label: ".card", sub: "transform", x: 1.7, y: -0.95, w: 2.3, h: 1.6, color: "#38bdf8" },
  { id: "badge", label: ".badge", sub: "z-index: 9999", x: 2.55, y: -0.4, w: 1.15, h: 0.55, color: "#f472b6" },
  { id: "header", label: "header", sub: "z-index: 10", x: 0, y: 1.55, w: 5.6, h: 0.75, color: "#a78bfa" },
  { id: "drop", label: ".dropdown", sub: "z-index: 20", x: 2.0, y: 0.75, w: 1.8, h: 1.3, color: "#fbbf24" },
];

function slabs(z: Record<string, number>, opts?: { hi?: string[]; dim?: string[]; order?: Record<string, number> }): Slab[] {
  return SLAB_BASE.map((s) => ({
    ...s,
    z: z[s.id] ?? 0,
    highlighted: opts?.hi?.includes(s.id),
    dimmed: opts?.dim?.includes(s.id),
    paintOrder: opts?.order?.[s.id],
  }));
}

const Z_FLAT = { page: 0, content: 0.03, card: 0.06, badge: 0.09, header: 0.12, drop: 0.15 };
const Z_DOM = { page: 0, content: 0.5, card: 0.85, badge: 1.1, header: 1.45, drop: 1.8 };
const Z_STACKED = { page: 0, content: 0.35, card: 0.7, badge: 0.88, header: 1.6, drop: 2.2 };
const Z_FIXED = { page: 0, content: 0.35, card: 2.8, badge: 2.98, header: 1.6, drop: 2.2 };

export function stackFrame(i: number): StackFrame {
  switch (i) {
    case 0:
      return { slabs: slabs(Z_FLAT), note: "the page as painted" };
    case 1:
      return { slabs: slabs(Z_DOM), note: "no z-index yet → DOM order decides" };
    case 2:
      return { slabs: slabs(Z_STACKED, { hi: ["header", "drop"] }), note: "z-index lifts positioned elements" };
    case 3:
      return { slabs: slabs(Z_STACKED, { hi: ["card"] }), note: "transform ⇒ new stacking context" };
    case 4:
      return { slabs: slabs(Z_STACKED, { hi: ["badge"] }), note: "9999… inside the card's slab" };
    case 5:
      return { slabs: slabs(Z_STACKED, { hi: ["badge", "drop"] }), note: "9999 loses to 20" };
    case 6:
      return { slabs: slabs(Z_STACKED, { dim: ["page", "content", "header", "drop"] }), grouped: true, note: "a stacking context is atomic" };
    case 7:
      return { slabs: slabs(Z_STACKED, { order: { page: 1, content: 2, card: 3, badge: 4, header: 5, drop: 6 } }), note: "final paint order" };
    case 8:
      return { slabs: slabs(Z_FIXED, { hi: ["card", "badge"] }), grouped: true, note: ".card { z-index: 30 } → whole group lifts" };
    case 9:
      return { slabs: slabs(Z_FIXED, { dim: ["page", "content", "header", "drop", "badge"], hi: ["card"] }), note: "many properties create contexts" };
    case 10:
      return { slabs: slabs({ ...Z_FIXED, content: 0.55 }, { hi: ["content"] }), note: "isolation: isolate — a context on purpose" };
    default:
      return { slabs: slabs(Z_FIXED) };
  }
}

function stackInspect(i: number) {
  const f = stackFrame(i);
  return {
    stackingContexts:
      i >= 3
        ? [
            { root: "html", children: ["header (z:10)", ".dropdown (z:20)", i >= 8 ? ".card (z:30, transform)" : ".card (transform, z:auto)"] },
            { context: ".card", reason: i >= 8 ? "z-index + transform" : "transform", children: [".badge (z:9999 — trapped here)"] },
          ]
        : [{ root: "html", children: i >= 2 ? ["header (z:10)", ".dropdown (z:20)"] : ["(DOM order only)"] }],
    slabs: f.slabs.map((s) => ({ element: s.label, zHeight: s.z, note: s.sub })),
    paintOrderSimplified:
      i >= 7
        ? ["1 root background", "2 negative z-index children", "3 in-flow content", "4 floats", "5 positioned z:auto / z:0", "6 positive z-index, ascending"]
        : undefined,
  };
}

export function stackSteps(): SimStep[] {
  const n: [string, string][] = [
    ["A flat lie", "Here's a page as your screen shows it: perfectly flat. But the browser maintains a genuine third axis internally — paint order. Let me lift the page into 2.5D so we can see it. Drag to orbit!"],
    ["DOM order by default", "With no z-index anywhere, overlapping elements paint in roughly DOM order — later elements paint on top. That's the default stacking, and it's fragile: reordering your HTML reorders your overlaps."],
    ["z-index enters", "The header gets z-index: 10 and the dropdown z-index: 20 (both positioned). They lift to their levels within the root stacking context. So far z-index behaves like everyone assumes: bigger number, higher slab."],
    ["A context is born", "The card has transform: translateZ(0) — and any transform makes an element a stacking context. Visually nothing changed, but the rules just changed profoundly: the card is now an isolated little universe for its descendants."],
    ["z-index: 9999", "Inside the card sits a badge with z-index: 9999. Watch closely: it rises — but only within the card's slab. Its 9999 is measured on the card's private axis, not the page's."],
    ["The classic trap", "And here's the bug every developer has hit: the 9999 badge renders below the z-index: 20 dropdown. Compare their heights. No number you put on the badge can fix this — 9999, 999999, it doesn't matter."],
    ["Contexts are atomic", "Why: a stacking context is painted as one atomic unit. The browser fully paints the card and everything in it, then places that flattened result at the card's own level. Children compete inside; the parent competes outside. z-index values are only comparable between siblings in the same context."],
    ["The real paint order", "The complete (simplified) recipe per context: background → negative z-index children → in-flow content → floats → z:auto positioned → positive z-index ascending. Elements interleave by this list first, DOM order as the tiebreaker."],
    ["The actual fix", "The fix lives on the context, not the child: give .card itself z-index: 30. The whole atomic group — card and badge together — lifts above the dropdown. When debugging z-index, always walk up to find which ancestor context you're really competing in."],
    ["Context creators", "Transforms aren't alone. opacity < 1, filter, will-change, position: fixed/sticky, contain: paint, mix-blend-mode and more all create stacking contexts. This is why adding a harmless-looking opacity: 0.99 can suddenly break your dropdown."],
    ["isolation: isolate", "You can also create a context on purpose with isolation: isolate — zero visual side effects, pure stacking containment. Great for components: isolate the widget so its internal z-index war can never leak out into the page."],
    ["The rule to remember", "z-index is not a global number line — it's a tree of local competitions. To reason about any overlap: find each element's nearest stacking context ancestor, then compare at the point where their contexts are siblings. Inspect shows the full context tree."],
  ];
  return n.map(([title, narration], i) => ({
    id: `stk-${i}`,
    title,
    narration,
    inspect: prune(stackInspect(i)),
    highlight:
      i === 3 ? ["card"] : i === 4 ? ["badge"] : i === 5 ? ["badge", "drop"] : i === 8 ? ["card", "badge"] : undefined,
  }));
}

/* ------------------------------------------------------------------ */
/* Sources per scenario                                                */
/* ------------------------------------------------------------------ */

export const LAYOUT_SOURCES: Record<ScenarioId, SourceSample[]> = {
  block: [
    {
      title: "block-flow.html",
      language: "html",
      code: `<body style="width: 360px">
  <div id="a">…</div>  <!-- height 56, margin-bottom 24 -->
  <div id="b">…</div>  <!-- height 72, margin-top 16 -->
  <div id="c">…</div>  <!-- height 48, margin-top 12 -->
</body>`,
    },
    {
      title: "styles.css",
      language: "css",
      code: `body { width: 360px; height: auto; }
#a { height: 56px; margin-bottom: 24px; }  /* width: auto → 360px */
#b { height: 72px; margin-top: 16px; }     /* 24 & 16 collapse → 24 */
#c { height: 48px; margin-top: 12px; }`,
    },
  ],
  flex: [
    {
      title: "flex.css",
      language: "css",
      code: `.row {
  display: flex;
  width: 360px;      /* shrink demo narrows to 280px */
  gap: 8px;
}
.a { flex: 1 1 100px; }   /* grow shrink basis */
.b { flex: var(--grow-b, 2) 1 120px; }
.c { flex: 1 1 80px; }

/* free space = 360 − 16 (gaps) − 300 (bases) = 44px */`,
    },
  ],
  grid: [
    {
      title: "grid.css",
      language: "css",
      code: `.shell {
  display: grid;
  width: 360px;
  grid-template-columns: 80px 1fr 2fr;
  gap: 8px;
}
/* leftover = 360 − 80 − 16 = 264px → 1fr = 88px, 2fr = 176px */
.feature { grid-column: 2 / 4; }   /* span lines 2→4 */
.avatar  { justify-self: center; align-self: center; }`,
    },
  ],
  position: [
    {
      title: "position.css",
      language: "css",
      code: `.container { position: relative; }  /* containing block for abs */

.b-relative { position: relative; top: 16px; left: 24px; }
.b-absolute { position: absolute; top: 12px; right: 12px; }
.b-fixed    { position: fixed; bottom: 12px; right: 12px; }

.sticky-header {
  position: sticky;
  top: 0;               /* stick threshold */
}`,
    },
  ],
  stacking: [
    {
      title: "stacking.html",
      language: "html",
      code: `<header style="position:relative; z-index:10">
  <div class="dropdown" style="position:absolute; z-index:20">…</div>
</header>
<main>…</main>
<div class="card" style="transform: translateZ(0)">
  <!-- transform ⇒ the card is a stacking context -->
  <span class="badge" style="position:relative; z-index:9999">NEW</span>
</div>`,
    },
    {
      title: "the-fix.css",
      language: "css",
      code: `/* 9999 on .badge can never beat the dropdown's 20,
   because .badge competes only inside .card's context. */
.card { z-index: 30; position: relative; }  /* lift the context */
/* or contain the chaos on purpose: */
.widget { isolation: isolate; }`,
    },
  ],
};

export function buildLayoutSteps(scenario: ScenarioId, growB: number): SimStep[] {
  switch (scenario) {
    case "block":
      return blockSteps();
    case "flex":
      return flexSteps(growB);
    case "grid":
      return gridSteps();
    case "position":
      return positionSteps();
    case "stacking":
      return stackSteps();
  }
}
