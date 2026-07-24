"use client";

import { useMemo, useState } from "react";
import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import { SCENARIOS } from "./sim";
import { Stage } from "./components";

const mod = getModule("event-propagation");

const internals = (
  <>
    <p>
      <strong>The path is computed up front.</strong> When an event is
      dispatched, the DOM spec builds the full propagation path — target,
      then every ancestor up to the window — <em>before</em> any listener
      runs. The path is a frozen snapshot: if a listener moves the target to
      a different parent mid-dispatch, the event still follows the original
      route. Blink stores this as a vector of{" "}
      <code>NodeEventContext</code> objects on the event itself.
    </p>
    <p>
      <strong>At-target ordering changed in 2021.</strong> Historically,
      listeners at the target fired in pure registration order regardless of
      their capture flag. The DOM spec was amended (and Chrome, Firefox and
      Safari followed) so the capture sweep invokes capture-flagged listeners
      at the target first, then the bubble sweep invokes the rest — each
      group in registration order. This exhibit shows the modern behavior.
    </p>
    <p>
      <strong>Passive listeners and scroll performance.</strong> For{" "}
      <code>touchstart</code>/<code>wheel</code>, the compositor thread wants
      to start scrolling immediately — but it must wait for the main thread
      in case a listener calls <code>preventDefault()</code>.{" "}
      <code>addEventListener(type, fn, {"{ passive: true }"})</code> is a
      promise never to cancel, so the compositor scrolls without waiting;{" "}
      <code>preventDefault()</code> inside a passive listener is ignored with
      a console warning. Modern browsers default these listeners to passive
      on window/document/body for exactly this reason.
    </p>
    <p>
      <strong>Why delegation saves memory.</strong> Every{" "}
      <code>addEventListener</code> stores an entry in the element&apos;s
      listener list and retains the handler closure (plus everything the
      closure captures) on the JS heap. A thousand rows with per-row handlers
      means a thousand live closures that must be re-created on each render.
      One delegated listener on a stable ancestor is a single heap entry for
      the list&apos;s whole lifetime — and it hears children added later for
      free. React&apos;s synthetic event system uses root-level delegation
      internally for the same reason.
    </p>
    <p>
      <strong>Shadow DOM (simplified away here).</strong> With shadow trees,
      the real path is the <em>composed path</em>, and events are retargeted
      so listeners outside a shadow root see the host, not internal nodes.
      This exhibit sticks to a single light-DOM tree.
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
      interval={3600}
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
