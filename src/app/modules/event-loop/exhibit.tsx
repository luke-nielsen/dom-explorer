"use client";

import { useState } from "react";
import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import { EL_SCENARIOS } from "./sim";
import { EventLoopStage } from "./components";

const mod = getModule("event-loop");

function Internals() {
  return (
    <>
      <p>
        <strong className="accent-text">There isn&apos;t one task queue.</strong> The HTML
        spec defines <em>task sources</em> — timers, user interaction, networking, DOM
        manipulation, postMessage — and each source feeds its own queue. The loop must keep
        order <em>within</em> a source but may prioritize <em>between</em> sources: Chromium
        boosts input tasks so a click handler can jump ahead of a pile of timer callbacks.
        Our single &quot;task queue&quot; lane is the honest simplification of that
        multi-queue reality.
      </p>
      <p>
        <strong className="accent-text">Microtask checkpoints.</strong> The microtask queue
        is drained whenever the JS stack empties — after every task, after every callback the
        browser invokes, even between steps of some spec algorithms. The drain runs until the
        queue is empty, including microtasks enqueued mid-drain. That&apos;s the double-edged
        sword: <code>promise.then</code> work is guaranteed to run before the next paint, but
        a microtask that re-queues itself starves rendering forever — the page hard-freezes,
        because the &quot;update the rendering&quot; step can never be reached.
      </p>
      <p>
        <strong className="accent-text">Rendering is a loop step, not magic.</strong> Once
        per display frame (vsync, ~16.7 ms at 60 Hz), the loop takes the &quot;update the
        rendering&quot; branch: run rAF callbacks, then recalc style, layout, paint, and hand
        layers to the compositor. Between frames it just keeps running tasks. This is why a
        200 ms task drops 12 frames — the render step simply never gets its turn — and why{" "}
        <code>requestAnimationFrame</code> is the only scheduling primitive aligned with
        frames rather than tasks.
      </p>
      <p>
        <strong className="accent-text">Chromium&apos;s scheduler.</strong> In Blink the
        &quot;event loop&quot; is implemented by a per-thread scheduler with prioritized task
        queues (input &gt; compositing &gt; loading &gt; timers &gt; idle). It can throttle
        background-tab timers to once per second or better, batch same-source tasks, and run{" "}
        <code>requestIdleCallback</code> work only when a frame has slack. The spec describes{" "}
        <em>what order must be observable</em>; schedulers are free to be clever underneath.
      </p>
      <p className="text-muted">
        Also simplified here: nested <code>setTimeout(…, 0)</code> gets clamped to 4 ms after
        five levels of nesting; awaiting a non-native thenable costs extra microtask ticks;
        and browsers may skip the render step entirely for frames where nothing changed.
      </p>
    </>
  );
}

export function Exhibit() {
  const [scenarioId, setScenarioId] = useState(EL_SCENARIOS[0].id);
  const scenario = EL_SCENARIOS.find((sc) => sc.id === scenarioId) ?? EL_SCENARIOS[0];

  const picker = (
    <div className="flex items-center gap-1 rounded-lg border border-line p-0.5">
      {EL_SCENARIOS.map((sc) => (
        <button
          key={sc.id}
          onClick={() => setScenarioId(sc.id)}
          className={`rounded-md px-2.5 py-1 text-xs transition ${
            sc.id === scenarioId ? "text-black" : "text-muted hover:text-foreground"
          }`}
          style={sc.id === scenarioId ? { background: mod.accent } : undefined}
        >
          {sc.label}
        </button>
      ))}
    </div>
  );

  return (
    <ModuleShell
      key={scenario.id}
      module={mod}
      steps={scenario.steps}
      source={scenario.source}
      internals={<Internals />}
      interval={3600}
      extraControls={picker}
    >
      {(_step, index) => (
        <EventLoopStage scenario={scenario} step={scenario.steps[index]} accent={mod.accent} />
      )}
    </ModuleShell>
  );
}
