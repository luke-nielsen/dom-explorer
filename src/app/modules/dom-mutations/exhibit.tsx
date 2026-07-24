"use client";

import { useMemo, useState } from "react";
import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import { SCENARIOS } from "./sim";
import { Stage } from "./components";

const mod = getModule("dom-mutations");

const internals = (
  <>
    <p>
      <strong>Mutations set dirty bits, frames pay the bill.</strong> In
      Blink, <code>appendChild</code> and friends mostly splice pointers and
      call <code>SetNeedsStyleRecalc</code> /{" "}
      <code>SetNeedsLayout</code> — flags that propagate up the tree. The
      actual style recalc, layout, paint and compositing happen later, once
      per rendering opportunity (<code>BeginMainFrame</code>), no matter how
      many mutations the task made. That&apos;s why batching writes into one
      task is free performance.
    </p>
    <p>
      <strong>Reading layout properties forces the bill early.</strong> If
      you read <code>offsetHeight</code> or call{" "}
      <code>getBoundingClientRect()</code> while layout is dirty, the engine
      must synchronously run style + layout right there —{" "}
      <em>forced synchronous layout</em>. Interleaving reads and writes in a
      loop (&quot;layout thrashing&quot;) forces it every iteration.
    </p>
    <p>
      <strong>innerHTML uses the real parser.</strong> Assigning{" "}
      <code>innerHTML</code> runs the full HTML parsing algorithm on a
      document fragment, then replaces all children. There is no diffing:
      identical-looking markup still produces brand-new node objects, which
      is why listeners, input state, selection and iframe documents inside
      the old subtree are all lost.
    </p>
    <p>
      <strong>Node lifetime is GC lifetime.</strong> Removing a node from
      the tree only unlinks it. The C++ DOM node and its JS wrapper are
      reclaimed together (Oilpan + V8 unified heap tracing) once nothing
      reachable references them. Any JS reference — a variable, a Map key, a
      closure captured by a listener elsewhere — pins the whole detached
      subtree. DevTools&apos; Memory panel lists these as &quot;Detached
      elements&quot;.
    </p>
    <p>
      <strong>MutationObserver rides the microtask checkpoint.</strong>{" "}
      Records are appended synchronously as mutations happen, but delivery
      is queued as a microtask — so callbacks run after the current task,
      before rendering. The deprecated Mutation Events fired synchronously
      per change and could re-enter the mutating algorithm mid-flight; the
      observer API exists specifically to fix that.
    </p>
    <p>
      <strong>Simplified here:</strong> we show React&apos;s classic
      synchronous diff; React 18+ runs reconciliation on the interruptible
      Fiber architecture with priority lanes, but the diffing heuristics
      (type comparison, keyed matching, O(n) single pass) are the same.
    </p>
  </>
);

export function Exhibit() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const scenario = useMemo(
    () => SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0],
    [scenarioId],
  );

  const picker = (
    <label className="flex items-center gap-2 text-xs text-muted">
      Scenario
      <select
        value={scenarioId}
        onChange={(e) => setScenarioId(e.target.value)}
        className="rounded-lg border border-line bg-panel px-2 py-1.5 text-xs text-foreground outline-none hover:bg-white/5"
      >
        {SCENARIOS.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <ModuleShell
      key={scenario.id}
      module={mod}
      steps={scenario.steps}
      source={scenario.source}
      internals={internals}
      interval={3800}
      extraControls={picker}
    >
      {(step, index) => (
        <Stage
          scenario={scenario}
          frame={scenario.frames[index]}
          highlight={step.highlight ?? []}
        />
      )}
    </ModuleShell>
  );
}
