"use client";

import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import type { SourceSample } from "@/lib/types";
import { PIPE_FRAMES, type PipeFrame } from "./data";
import { PipelineStage } from "./stage";

const mod = getModule("pipeline");

const source: SourceSample[] = [
  {
    title: "page.html",
    language: "html",
    code: `<html>
  <head><style>…</style></head>
  <body>
    <h1>Hello</h1>
    <div class="box"></div>
    <p class="hidden">unseen</p>
  </body>
</html>`,
  },
  {
    title: "styles.css",
    language: "css",
    code: `body      { background: #0b0b12; color: #e8e8f2; }
h1        { font-size: 32px; margin: 16px; }
.hidden   { display: none; }
.box      { width: 200px; height: 120px;
            background: #22d3ee;
            transform: translateX(0);
            will-change: transform; }
.box::before { content: "★"; }`,
  },
  {
    title: "invalidations.js",
    language: "js",
    code: `const box = document.querySelector(".box");

// paint + composite (layout skipped — geometry unchanged)
box.style.background = "hotpink";

// layout + paint + composite (geometry changed)
box.style.width = "300px";

// composite only (own layer: compositor thread moves the texture)
box.style.transform = "translateX(80px)";`,
  },
];

function Internals() {
  return (
    <>
      <p>
        <strong className="accent-text">In Blink</strong> the pipeline is literally a function:{" "}
        <code>LocalFrameView::UpdateLifecyclePhases</code> walks the document through style →
        layout → compositing-inputs → pre-paint → paint each frame, and each phase is skipped
        when nothing dirtied it. The &quot;stations&quot; in this exhibit map to those
        lifecycle phases.
      </p>
      <p>
        <strong className="accent-text">The render tree</strong> is called the{" "}
        <em>layout tree</em> in modern Blink (<code>LayoutObject</code>s). It&apos;s built
        during style recalc: one layout object per box-generating element, plus extras for
        pseudo-elements and anonymous boxes (e.g. wrapping raw text), minus{" "}
        <code>display:none</code> subtrees and non-rendered elements like{" "}
        <code>head</code>.
      </p>
      <p>
        <strong className="accent-text">Layout</strong> is LayoutNG: an immutable
        fragment-tree design where each pass produces constraint-space → fragment results that
        can be cached and reused per subtree. <strong>Paint</strong> produces{" "}
        <code>cc::PaintRecord</code> display lists per stacking context.{" "}
        <strong>Composite</strong> is the cc (&quot;Chrome compositor&quot;) thread: layerize
        → raster tiles on worker threads → activate → draw quads in the GPU process — the{" "}
        main thread is only needed up through paint.
      </p>
      <p>
        <strong className="accent-text">Invalidation</strong> is tracked per-stage with dirty
        bits: style invalidation sets, layout&apos;s <code>NeedsLayout</code> flags, paint
        invalidation rectangles, and compositor damage. The three demo steps at the end
        (background / width / transform) show the three classic entry floors — the basis of
        every &quot;prefer transform &amp; opacity&quot; performance rule.
      </p>
      <p className="text-muted">
        Simplifications: real Chromium interleaves these phases per-frame with rAF callbacks
        and intersection observers; compositing decisions are subtler than &quot;has a
        transform&quot; (overlap, scrolling, containment all matter); and the display list
        shown is heavily abbreviated.
      </p>
    </>
  );
}

export function Exhibit() {
  return (
    <ModuleShell
      module={mod}
      steps={PIPE_FRAMES}
      source={source}
      internals={<Internals />}
      interval={4600}
    >
      {(step, index) => (
        <PipelineStage frame={PIPE_FRAMES[index] as PipeFrame} accent={mod.accent} />
      )}
    </ModuleShell>
  );
}
