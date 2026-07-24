/**
 * Pure-data lesson frontmatter, importable from Server Components
 * (generateStaticParams / generateMetadata / the course index).
 * The full lesson bodies live in the .tsx files, which contain interactive
 * demo components and therefore may only be imported from the client graph.
 */
export interface LessonMeta {
  slug: string;
  order: number;
  title: string;
  summary: string;
  duration: number;
  accent: string;
}

export const LESSON_META: LessonMeta[] = [
  {
    slug: "introduction",
    order: 1,
    title: "Welcome to the Machine",
    summary:
      "What a browser really is: a multi-process operating system for documents. Follow a URL all the way to pixels, meet the processes and threads doing the work, and learn how to explore the rest of this museum.",
    duration: 18,
    accent: "#22d3ee",
  },
  {
    slug: "dom",
    order: 2,
    title: "The DOM",
    summary:
      "The Document Object Model is a live tree of objects — not your HTML source, and not what you see on screen. Learn nodes vs elements, the API surface, live vs static collections, and what DOM construction really costs.",
    duration: 20,
    accent: "#22d3ee",
  },
  {
    slug: "cssom",
    order: 3,
    title: "The CSSOM",
    summary:
      "How CSS text becomes the CSS Object Model, why stylesheets block rendering, what selector matching really costs, and how to wield specificity instead of fighting it.",
    duration: 20,
    accent: "#a78bfa",
  },
  {
    slug: "rendering",
    order: 4,
    title: "The Rendering Pipeline",
    summary:
      "How a browser turns DOM and CSS into pixels every frame: the critical rendering path, what blocks it, which CSS properties re-run which stages, and how to read it all in DevTools.",
    duration: 20,
    accent: "#f472b6",
  },
  {
    slug: "painting",
    order: 5,
    title: "Painting",
    summary:
      "What paint actually costs and why: paint areas, expensive effects, layer promotion and its memory tax, will-change, contain: paint — and how to see repaints with DevTools paint flashing.",
    duration: 18,
    accent: "#fb923c",
  },
  {
    slug: "js-engine",
    order: 6,
    title: "The JavaScript Engine",
    summary:
      "How V8 turns your source into machine code: parsing, bytecode, the optimizing-JIT tier ladder, hidden classes and inline caches — plus why writing boring, consistent code is the fastest optimization you'll ever make.",
    duration: 20,
    accent: "#facc15",
  },
  {
    slug: "layout",
    order: 7,
    title: "Layout",
    summary:
      "The geometry phase: the box model, formatting contexts, margin collapsing, intrinsic vs extrinsic sizing, honest mental models for flex and grid, and the layout bugs everyone hits.",
    duration: 22,
    accent: "#34d399",
  },
  {
    slug: "performance",
    order: 8,
    title: "Performance & the Frame Budget",
    summary:
      "RAIL and the Core Web Vitals, the 16.7 ms frame budget, long tasks, and how to measure and schedule work — performance.now, PerformanceObserver, chunking, requestIdleCallback and isInputPending — so the main thread never keeps the user waiting.",
    duration: 20,
    accent: "#4ade80",
  },
  {
    slug: "memory",
    order: 9,
    title: "Memory & Garbage Collection",
    summary:
      "The JS memory model from stack frames to heap generations: how the collector decides what lives, the four classic leak patterns that defeat it, weak references, and how to hunt leaks with DevTools heap snapshots.",
    duration: 20,
    accent: "#f87171",
  },
  {
    slug: "accessibility",
    order: 10,
    title: "Accessibility",
    summary:
      "The browser builds a second tree you rarely see: the accessibility tree. Learn how DOM and ARIA map onto it, what screen readers actually consume, why semantic HTML matters mechanically, and how to manage focus — then prove it in a keyboard-only challenge.",
    duration: 18,
    accent: "#60a5fa",
  },
  {
    slug: "animations",
    order: 11,
    title: "Animations",
    summary:
      "Why transform and opacity glide at 60fps while left and width stutter: the two-thread model of browser animation, CSS vs rAF vs WAAPI, easing, and the FLIP technique that turns layout animations into compositor animations.",
    duration: 18,
    accent: "#2dd4bf",
  },
  {
    slug: "optimization",
    order: 12,
    title: "Optimization",
    summary:
      "The capstone: everything the museum taught, weaponized. Critical-rendering-path tuning, layout-thrash elimination, content-visibility, list virtualization, debounce/throttle, React memoization — and the discipline of measuring before touching any of it.",
    duration: 22,
    accent: "#e879f9",
  },
];

export function lessonMeta(slug: string): LessonMeta {
  const meta = LESSON_META.find((m) => m.slug === slug);
  if (!meta) throw new Error(`Unknown lesson: ${slug}`);
  return meta;
}
