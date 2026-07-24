"use client";

import { useMemo, useState } from "react";
import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import type { SourceSample } from "@/lib/types";
import { SCENARIOS, type ParseFrame } from "./data";
import { ParserStage } from "./stage";

const mod = getModule("html-parsing");

function Internals() {
  return (
    <>
      <p>
        <strong className="accent-text">The WHATWG tokenizer</strong> is a state machine with
        ~80 states defined character by character in the HTML Standard (§13.2.5). It starts in
        the <em>Data</em> state; <code>&lt;</code> moves it to <em>Tag open</em>, a letter to{" "}
        <em>Tag name</em>, whitespace to <em>Before attribute name</em>, and so on. There is no
        regular expression that can parse HTML — this state machine is the only correct way,
        and it is why every conforming browser tokenizes identically, including recovery from
        garbage input.
      </p>
      <p>
        Some states are entered on the <em>tree builder&apos;s</em> orders: after{" "}
        <code>&lt;title&gt;</code> the tokenizer is switched to <em>RCDATA</em> (character
        references decoded, tags ignored), after <code>&lt;script&gt;</code> to{" "}
        <em>Script data</em>, after <code>&lt;style&gt;</code> to <em>RAWTEXT</em>. The two
        stages are a feedback loop, not a one-way pipe.
      </p>
      <p>
        <strong className="accent-text">Insertion modes</strong> are the tree builder&apos;s own
        state machine (§13.2.6): <em>initial → before html → before head → in head → after head
        → in body → after body → after after body</em>, with side quests like{" "}
        <em>in table</em>, <em>in select</em> and <em>text</em>. Each mode is a big switch over
        token types; this is where implied tags, auto-closing (<code>&lt;p&gt;</code> before{" "}
        <code>&lt;div&gt;</code>), foster parenting of misplaced table content, and the
        adoption-agency algorithm for misnested formatting elements live.
      </p>
      <p>
        <strong className="accent-text">In Blink</strong>, this is{" "}
        <code>HTMLDocumentParser</code> driving <code>HTMLTokenizer</code> and{" "}
        <code>HTMLTreeBuilder</code>. Parsing yields to the event loop periodically so long
        documents don&apos;t freeze the tab, and DOM construction batches node insertions.
      </p>
      <p>
        <strong className="accent-text">The speculative preload scanner</strong>{" "}
        (<code>HTMLPreloadScanner</code>) is a second, stripped-down tokenizer that runs ahead
        whenever the real parser blocks on a script. It builds no DOM — it only spots{" "}
        <code>src</code>/<code>href</code>/<code>srcset</code> and{" "}
        <code>&lt;meta viewport&gt;</code> and kicks off fetches early. Measurements from the
        Chrome team attribute roughly 20% of page-load improvement to it. Modern Chrome even
        runs it off the main thread.
      </p>
      <p className="text-muted">
        Simplifications in this exhibit: character tokens are batched (the spec emits one per
        character), attribute states are collapsed into two badges, and{" "}
        <code>body</code>/<code>html</code> are shown popped at the end although the spec keeps
        them on the stack until EOF.
      </p>
    </>
  );
}

export function Exhibit() {
  const [scenarioId, setScenarioId] = useState("well");
  const scenario = useMemo(
    () => SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0],
    [scenarioId],
  );

  const source: SourceSample[] = useMemo(
    () => [{ title: `${scenario.id}.html`, language: "html", code: scenario.source }],
    [scenario],
  );

  const picker = (
    <div className="flex gap-1">
      {SCENARIOS.map((s) => (
        <button
          key={s.id}
          onClick={() => setScenarioId(s.id)}
          className="rounded-lg border px-2.5 py-1.5 text-xs transition"
          style={
            s.id === scenario.id
              ? { background: mod.accent, color: "#000", borderColor: mod.accent }
              : { borderColor: "rgba(255,255,255,0.09)", color: "var(--muted)" }
          }
        >
          {s.label}
        </button>
      ))}
    </div>
  );

  return (
    <ModuleShell
      key={scenario.id}
      module={mod}
      steps={scenario.frames}
      source={source}
      internals={<Internals />}
      extraControls={picker}
      interval={4200}
    >
      {(step, index) => (
        <ParserStage scenario={scenario} frame={scenario.frames[index] as ParseFrame} />
      )}
    </ModuleShell>
  );
}
