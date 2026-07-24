"use client";

import { useMemo, useState } from "react";
import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import type { SimStep } from "@/lib/types";
import { buildLayoutSteps, LAYOUT_SOURCES, SCENARIOS, type ScenarioId } from "./sim";
import { BlockStage, FlexStage, GridStage, PositionStage, StackingStage } from "./stages";

const mod = getModule("layout");

function Internals() {
  return (
    <>
      <p>
        In Blink, layout is <strong>LayoutNG</strong>: a functional-style engine where a parent passes a{" "}
        <em>constraint space</em> (available width, writing mode, float info) down to each child and receives an
        immutable <em>fragment</em> ({`{size, baselines, children}`}) back. That top-down/bottom-up handshake is exactly
        the sweep you see in the block and flex scenarios.
      </p>
      <p>
        Results are aggressively cached: if a node&apos;s constraint space and style are unchanged, its previous fragment is
        reused and whole subtrees are skipped. This is why touching <code>width</code> on a deep container is so much
        more expensive than touching it on a leaf — the invalidation fans out to everything whose constraints changed.
      </p>
      <p>
        Flex and grid are separate algorithms living inside the same walk. Flex may lay a child out twice (measure pass,
        then final pass) — the spec calls the first result the &quot;hypothetical main size.&quot; Grid resolves tracks with a
        multi-step sizing algorithm (fixed → intrinsic → <code>fr</code>) before any item is positioned.
      </p>
      <p>
        Stacking is resolved at paint time, not layout time: the paint system walks stacking contexts recursively in the
        CSS 2.1 Appendix E order (simplified in the exhibit). A stacking context&apos;s descendants are collected and
        painted as one atomic unit — the reason <code>z-index: 9999</code> cannot escape a low parent context.
      </p>
      <p className="text-muted">
        Simplifications here: real margin collapsing handles chains of empty blocks and negative margins; sticky
        positioning interacts with scroll containers, not just the viewport; and fragment trees carry far more state
        (baselines, break tokens for pagination) than the {`{x, y, w, h}`} shown.
      </p>
    </>
  );
}

export function Exhibit() {
  const [scenario, setScenario] = useState<ScenarioId>("block");
  const [growB, setGrowB] = useState(2);

  const steps: SimStep[] = useMemo(() => buildLayoutSteps(scenario, growB), [scenario, growB]);
  const source = LAYOUT_SOURCES[scenario];

  const picker = (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Layout scenario">
      {SCENARIOS.map((s) => (
        <button
          key={s.id}
          onClick={() => setScenario(s.id)}
          className={`rounded-lg border px-2.5 py-1.5 text-xs transition ${
            scenario === s.id ? "border-transparent font-semibold text-black" : "border-line text-muted hover:text-foreground"
          }`}
          style={scenario === s.id ? { background: mod.accent } : undefined}
        >
          {s.label}
        </button>
      ))}
    </div>
  );

  return (
    <ModuleShell
      key={scenario}
      module={mod}
      steps={steps}
      source={source}
      internals={<Internals />}
      interval={3600}
      extraControls={picker}
    >
      {(step, index) => {
        switch (scenario) {
          case "block":
            return <BlockStage index={index} highlight={step.highlight} />;
          case "flex":
            return <FlexStage index={index} highlight={step.highlight} growB={growB} setGrowB={setGrowB} />;
          case "grid":
            return <GridStage index={index} highlight={step.highlight} />;
          case "position":
            return <PositionStage index={index} highlight={step.highlight} />;
          case "stacking":
            return <StackingStage index={index} />;
        }
      }}
    </ModuleShell>
  );
}
