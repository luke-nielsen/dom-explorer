"use client";

import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import { compositorSteps, COMP_SOURCES } from "./sim";
import { CompositorStage } from "./stage";

const mod = getModule("compositor");
const steps = compositorSteps();

function Internals() {
  return (
    <>
      <p>
        In Chromium the compositor is <code>cc</code> (&quot;Chrome compositor&quot;), running on a dedicated{" "}
        <strong>compositor thread</strong> in each renderer process. The main thread builds a layer tree and{" "}
        <em>commits</em> it; the compositor thread keeps its own copy plus a third &quot;active&quot; tree it draws from, so it
        can produce frames even mid-commit.
      </p>
      <p>
        Scrolling: input events go to the compositor thread first. If the scroller has no reason to consult main (no
        non-passive wheel/touch listeners, no <code>position: fixed</code> repaint dependencies), it applies the delta
        to the layer&apos;s scroll offset and draws — that&apos;s &quot;impl-thread scrolling.&quot; This is also why{" "}
        <code>{`{ passive: true }`}</code> listeners matter: a non-passive listener forces the compositor to wait for JS
        to maybe call <code>preventDefault()</code>.
      </p>
      <p>
        Composited animations: when a CSS animation/transition touches only <code>transform</code> or{" "}
        <code>opacity</code> on its own layer, Blink hands the timing curve to the compositor, which ticks it per vsync.
        The Web Animations API exposes this as &quot;replaceable&quot; compositor animations. Anything touching layout
        properties runs the full main-thread pipeline per frame.
      </p>
      <p>
        Frame assembly happens in the separate <strong>viz/GPU process</strong>: every renderer submits a{" "}
        <em>CompositorFrame</em> of draw quads; viz aggregates surfaces (tabs, browser UI, video overlays) and issues
        GL/Vulkan calls, then presents at vsync. Simplifications here: I merged viz and cc into one lane, and real
        layer trees also carry scroll/clip/effect <em>property trees</em> rather than per-layer values.
      </p>
    </>
  );
}

export function Exhibit() {
  return (
    <ModuleShell module={mod} steps={steps} source={COMP_SOURCES} internals={<Internals />} interval={3800}>
      {(step, index) => <CompositorStage index={index} highlight={step.highlight} />}
    </ModuleShell>
  );
}
