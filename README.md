# DOM Explorer

An interactive museum of browser internals — part exhibit hall, part game,
narrated by Lumen, the resident AI instructor.

Ten animated exhibits cover everything between raw HTML and pixels on screen:

| # | Exhibit | What you'll see |
|---|---------|-----------------|
| 01 | HTML Parsing | Tokenizer, tree construction, error recovery, streaming |
| 02 | CSS & the CSSOM | Selector matching, specificity, inheritance, cascade |
| 03 | Render Tree & Pipeline | DOM + CSSOM → layout → paint → composite, in 3D |
| 04 | Layout Engine | Block flow, flexbox, grid, positioning, stacking contexts |
| 05 | Paint | Display lists, rasterization, GPU upload |
| 06 | Compositor | GPU layers, smooth scrolling, compositor-only animations |
| 07 | JavaScript Engine | Call stack, scope chain, heap, closures, GC |
| 08 | Event Loop | Tasks, microtasks, rAF, rendering, async/await |
| 09 | Event Propagation | Capture → target → bubble, stopPropagation, preventDefault |
| 10 | DOM Mutations | appendChild vs innerHTML, React reconciliation, MutationObserver |

Every exhibit supports **pause / step / rewind / speed**, orbitable 3D scenes,
click-to-inspect on every object, an **Inspect** tab showing the live data
structures, a **Source** tab, and a browser-**Internals** tab.

There's also a **guided tour** (`/tour`) and a twelve-lesson **course**
(`/learn`) with interactive demos, quizzes and performance experiments.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind v4 · React Three Fiber /
Three.js · framer-motion · GSAP

## Develop

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

See `CONVENTIONS.md` for the exhibit/lesson authoring contract.
