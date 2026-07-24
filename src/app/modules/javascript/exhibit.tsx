"use client";

import { useState } from "react";
import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import { SCENARIOS } from "./data";
import { JsStage } from "./components";

const mod = getModule("javascript");

function Internals() {
  return (
    <>
      <p>
        <strong className="accent-text">V8&apos;s execution tiers.</strong> Your source is
        parsed to an AST, then <em>Ignition</em> compiles it to compact bytecode and starts
        interpreting immediately. Hot functions climb a tier ladder:{" "}
        <em>Sparkplug</em> (a non-optimizing baseline compiler that turns bytecode 1:1 into
        machine code), <em>Maglev</em> (a fast mid-tier optimizer using feedback), and
        finally <em>TurboFan</em>, which performs aggressive speculative optimization. If a
        speculation proves wrong — say a variable that was always a number becomes a string
        — the code <em>deoptimizes</em> back down and execution falls back to bytecode.
      </p>
      <p>
        <strong className="accent-text">Hidden classes (shapes).</strong> JS objects look
        like hash maps, but engines secretly give every object a <em>hidden class</em>{" "}
        describing its property layout. Objects built with the same properties in the same
        order share a shape, so a property access compiles down to &quot;load offset 16&quot; —
        as fast as a C struct field. Inline caches remember the shapes seen at each access
        site; sites that only ever see one shape (monomorphic) are the fastest code paths
        in the engine.
      </p>
      <p>
        <strong className="accent-text">Scopes really are heap objects.</strong> What this
        exhibit shows as an &quot;Environment&quot; blob is real: when a closure captures a
        variable, V8 allocates a <code>Context</code> object on the heap holding the
        captured slots, and the closure keeps a pointer to it. Uncaptured locals never
        leave the stack — that&apos;s a simplification we draw honestly by only promoting{" "}
        <code>count</code> when the inner function needs it.
      </p>
      <p>
        <strong className="accent-text">Generational GC.</strong> V8&apos;s heap is split
        into a small <em>new space</em> (the nursery) and a large <em>old space</em>. The{" "}
        <em>Scavenger</em> collects the nursery by copying the few survivors out and
        declaring everything left behind free — cost proportional to survivors, so short-lived
        garbage is nearly free. Objects that survive two scavenges are promoted to old
        space, collected by the major GC: concurrent marking on background threads, then a
        brief stop-the-world pause to finish marking and sweep/compact. The single-pause
        mark &amp; sweep in this exhibit is the honest cartoon of that machinery.
      </p>
      <p className="text-muted">
        Simplified here: real V8 marking runs concurrently with your JS, uses tri-color
        marking with write barriers, and never literally pauses at nice story moments. The
        reachability rule, however, is exact: only what a root can reach survives.
      </p>
    </>
  );
}

export function Exhibit() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const scenario = SCENARIOS.find((sc) => sc.id === scenarioId) ?? SCENARIOS[0];

  const picker = (
    <div className="flex items-center gap-1 rounded-lg border border-line p-0.5">
      {SCENARIOS.map((sc) => (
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
      source={[scenario.source]}
      internals={<Internals />}
      interval={3600}
      extraControls={picker}
    >
      {(_step, index) => (
        <JsStage scenario={scenario} step={scenario.steps[index]} accent={mod.accent} />
      )}
    </ModuleShell>
  );
}
