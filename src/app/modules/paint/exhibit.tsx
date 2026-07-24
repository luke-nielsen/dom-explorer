"use client";

import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import { paintSteps, PAINT_SOURCES } from "./sim";
import { PaintStage } from "./stage";

const mod = getModule("paint");
const steps = paintSteps();

function Internals() {
  return (
    <>
      <p>
        Chromium paints with <strong>Skia</strong>, the same 2D graphics library behind Android and Flutter. The
        &quot;display list&quot; in this exhibit is Skia&apos;s <code>SkPicture</code> / Blink&apos;s <code>PaintRecord</code>: an
        immutable, replayable op buffer. Recording is cheap and main-thread; replaying (raster) is moved off-thread.
      </p>
      <p>
        This <em>retained</em> approach differs from immediate-mode drawing (like a raw <code>&lt;canvas&gt;</code> 2D
        context), where commands rasterize the moment you issue them and nothing is remembered. Retained display lists
        buy replayability: re-raster at a new zoom level, on another thread, or only inside an invalidated region.
      </p>
      <p>
        Real Blink records paint in <em>paint chunks</em> grouped by property-tree state (transform, clip, effect), one
        set per composited layer — the single combined list here is a simplification. Paint order follows CSS 2.1
        Appendix E: per stacking context, backgrounds → negative z-index → blocks → floats → inlines → positive
        z-index, and per element, background → border → contents → outline.
      </p>
      <p>
        Tiling is managed by <code>cc</code> (the compositor library): 256×256 (or 512×512) tiles per layer, with a
        priority queue ordered by distance to the visible rect plus scroll direction. Low-res &quot;preview&quot; tiles can be
        rastered first during fast scrolls — that&apos;s the checkerboard/blur you sometimes glimpse. With GPU raster
        (the default on modern hardware), Skia issues GPU commands directly and the explicit upload step disappears.
      </p>
    </>
  );
}

export function Exhibit() {
  return (
    <ModuleShell module={mod} steps={steps} source={PAINT_SOURCES} internals={<Internals />} interval={3800}>
      {(step, index) => <PaintStage index={index} highlight={step.highlight} />}
    </ModuleShell>
  );
}
