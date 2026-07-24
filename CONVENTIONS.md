# DOM Explorer — build conventions for module & lesson authors

DOM Explorer is an interactive "museum of browser internals": Next.js 16 (App
Router, Turbopack), React 19, TypeScript, Tailwind v4, React Three Fiber 9,
framer-motion 12, GSAP, zustand. Dark museum aesthetic — glassy panels, one
neon accent color per module, subtle glow.

## Hard rules

- **Only create/edit files you own** (your assigned `src/app/modules/<slug>/`
  directories and assigned `src/lib/lessons/<slug>.tsx` files). Never edit
  shared files (`src/lib/*`, `src/components/*`, layout, globals.css,
  package.json). Never install packages.
- Verify with `npx tsc --noEmit` (from the repo root) when done. Do **not**
  run `npm run build` or `npm run dev` (other agents are working in parallel;
  builds collide).
- `params` in server pages is a `Promise` (Next 16). Module `page.tsx` files
  are already generated — **do not touch them**; implement `exhibit.tsx`.
- Everything interactive is a client component (`"use client"`). Lesson files
  must NOT have `"use client"` (they're imported by both server metadata code
  and the client LessonView; demo components inside them may still use hooks —
  they render inside a client boundary).
- No external assets, no network calls, no new fonts. Emoji/unicode glyphs are
  fine.

## The exhibit contract (`src/app/modules/<slug>/exhibit.tsx`)

Export `Exhibit`, a client component. Use the shared shell:

```tsx
"use client";
import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import type { SimStep, SourceSample } from "@/lib/types";

const mod = getModule("<slug>");
const steps: SimStep[] = [
  { id: "t1", title: "Short label", narration: "What Lumen the AI instructor says.", inspect: { anything: "shown in Inspect tab" }, highlight: ["node-id"] },
  // 10–25 steps: a real story with a beginning, middle, end
];
const source: SourceSample[] = [{ title: "demo.html", language: "html", code: "..." }];

export function Exhibit() {
  return (
    <ModuleShell module={mod} steps={steps} source={source} internals={<p>How real browsers implement this…</p>} interval={3400}>
      {(step, index, player) => <YourVisualization step={step} index={index} />}
    </ModuleShell>
  );
}
```

What the shell already gives you (do NOT rebuild these): playback
(pause/step/rewind/speed/scrubber), step list, narrator with typewriter, the
Inspect tab (renders `step.inspect` as a collapsible tree), Source tab
(renders `source`), Internals tab (renders your `internals` node), accent
theming (`--accent` CSS var is set to the module color — use
`var(--accent)`, `.accent-text`, `.glow`, `.glass` utilities).

Your job is the **stage**: the render-prop child fills the main area
(`h-full`). Drive everything from `index`/`step` so stepping backward works —
**visual state must be a pure function of the step index** (framer-motion
`animate`/`layout` transitions between states; avoid one-way imperative
timelines that can't rewind).

- 2D visualizations: plain divs/SVG + framer-motion (`motion.div`,
  `AnimatePresence`, `layoutId`). Most modules are best served 2D.
- 3D visualizations: use `Scene` (`@/components/three/Scene`) + `NodeBox` +
  `Wire` (`@/components/three/NodeBox`, `.../Wire`). Scene already has orbit
  controls (rotate/zoom), lighting, fog. `NodeBox` supports
  `highlighted`/`dimmed`/`onClick`. Mark highlighted nodes from
  `step.highlight`.
- Clicking objects should reveal detail (set local state, show a small glass
  panel over the stage with the object's data).
- Populate `inspect` on every step with the real data structure at that
  moment (token arrays, tree snapshots, call stacks, queues…). This powers
  the "inspect every data structure" feature.
- Give every step real narration (2–3 sentences, friendly expert tone,
  technically accurate — this is the AI instructor speaking).
- If your module benefits from multiple scenarios (e.g. different HTML
  inputs, different CSS), pass a scenario picker via the shell's
  `extraControls` prop and swap the `steps` array accordingly (keep
  `steps` memoized per scenario; ModuleShell resets naturally since the
  player clamps).

You may add extra support files inside your module directory
(`components.tsx`, `sim.ts`, `data.ts`…).

### Accuracy bar

Content must be technically correct for a modern Blink-like browser
(tokenizer states, tree-builder insertion modes, style/layout/paint/composite
phases, task/microtask semantics, etc.). Simplify honestly: say "simplified"
in narration/internals where you deviate. A senior engineer should learn
something true from every step.

## The lesson contract (`src/lib/lessons/<slug>.tsx`)

Overwrite the stub, keeping `slug`, `order`, `accent` as-is. Export
`lesson: Lesson` (see `src/lib/types.ts`). Sections: `text` (paragraph
strings; `**bold**`, `*italic*`, `` `code` `` supported), `code`, `demo`
(a self-contained interactive React component defined in the same file —
hooks allowed, framer-motion allowed, keep it dependency-free otherwise),
`quiz` (3–5 questions with explanations). Every lesson needs: ≥1 interactive
demo, ≥1 quiz, ≥1 hands-on experiment (a demo variant that lets the user
change an input and observe a measurable difference — e.g. a mini benchmark
using `performance.now()`), and `relatedModules` pointing at 1–3 module slugs
(valid slugs: html-parsing, css, pipeline, layout, paint, compositor,
javascript, event-loop, event-propagation, dom-mutations). Aim for a
15–25 minute read per lesson: 6–12 sections, substantial prose.

## Style crib

- Panels: `className="glass p-4"`. Muted text: `text-muted`. Mono: `font-mono`.
- Buttons: `rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5`.
- Accent-colored fill button: `style={{ background: "var(--accent)" }}` + `text-black`.
- Keep the stage readable at 1280×700 and stacked mobile (the shell handles
  the frame; make your stage `h-full w-full` and scroll internally if needed).
