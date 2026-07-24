import type { ModuleDef } from "./types";

export const MODULES: ModuleDef[] = [
  {
    slug: "html-parsing",
    order: 1,
    title: "HTML Parsing",
    tagline: "From bytes to DOM tree",
    description:
      "Watch the tokenizer slice raw HTML into tokens, the tree builder assemble the DOM, error recovery repair broken markup, and the streaming parser build the page before it has even finished downloading.",
    accent: "#22d3ee",
    glyph: "⟨⟩",
  },
  {
    slug: "css",
    order: 2,
    title: "CSS & the CSSOM",
    tagline: "Selectors, specificity, cascade",
    description:
      "See stylesheets become the CSSOM, watch selectors match right-to-left against DOM nodes, and learn how specificity, inheritance and the cascade decide every property's winner.",
    accent: "#a78bfa",
    glyph: "{}",
  },
  {
    slug: "pipeline",
    order: 3,
    title: "Render Tree & Pipeline",
    tagline: "DOM + CSSOM → pixels",
    description:
      "The full critical rendering path in 3D: DOM and CSSOM fuse into the render tree, then flow through layout, paint and composite — every stage animated.",
    accent: "#f472b6",
    glyph: "⤓",
  },
  {
    slug: "layout",
    order: 4,
    title: "Layout Engine",
    tagline: "Block, flex, grid, stacking",
    description:
      "How the browser turns styles into geometry: block flow, flexbox negotiation, grid tracks, positioning schemes and the stacking contexts that decide what paints on top.",
    accent: "#34d399",
    glyph: "▦",
  },
  {
    slug: "paint",
    order: 5,
    title: "Paint",
    tagline: "Display lists to pixels",
    description:
      "Layout boxes become paint commands, paint commands become rasterized tiles, and tiles are uploaded to the GPU as textures — watch each phase happen.",
    accent: "#fb923c",
    glyph: "🖌",
  },
  {
    slug: "compositor",
    order: 6,
    title: "Compositor",
    tagline: "The GPU's parallel universe",
    description:
      "Explore GPU layers in 3D: why scrolling is smooth, why transform and opacity animations skip the main thread, and how the compositor assembles the final frame.",
    accent: "#60a5fa",
    glyph: "▤",
  },
  {
    slug: "javascript",
    order: 7,
    title: "JavaScript Engine",
    tagline: "Stack, heap, closures, GC",
    description:
      "Step through execution contexts and the scope chain, watch objects allocate on the heap, see closures capture variables, and follow the garbage collector marking and sweeping.",
    accent: "#facc15",
    glyph: "ƒ",
  },
  {
    slug: "event-loop",
    order: 8,
    title: "Event Loop",
    tagline: "Tasks, microtasks, frames",
    description:
      "The heartbeat of the browser: macrotasks, the microtask queue, requestAnimationFrame and the render pipeline — with Promises and async/await traced through every queue.",
    accent: "#4ade80",
    glyph: "↻",
  },
  {
    slug: "event-propagation",
    order: 9,
    title: "Event Propagation",
    tagline: "Capture → target → bubble",
    description:
      "Follow a click as it dives from window to target and bubbles back up, and see exactly what stopPropagation and preventDefault change along the way.",
    accent: "#f87171",
    glyph: "◉",
  },
  {
    slug: "dom-mutations",
    order: 10,
    title: "DOM Mutations",
    tagline: "Why changing the DOM costs",
    description:
      "appendChild, innerHTML, textContent, React reconciliation and MutationObserver — what each mutation really does to the tree and which rendering work it triggers.",
    accent: "#2dd4bf",
    glyph: "⇄",
  },
];

export function getModule(slug: string): ModuleDef {
  const mod = MODULES.find((m) => m.slug === slug);
  if (!mod) throw new Error(`Unknown module: ${slug}`);
  return mod;
}

export function nextModule(slug: string): ModuleDef | undefined {
  const mod = getModule(slug);
  return MODULES.find((m) => m.order === mod.order + 1);
}
