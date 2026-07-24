"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import type { ModuleDef, SimStep, SourceSample } from "@/lib/types";
import { nextModule } from "@/lib/registry";
import { usePlayer, type Player } from "@/lib/player";
import { PlaybackControls } from "./PlaybackControls";
import { Narrator } from "./Narrator";
import { Inspector } from "./Inspector";
import { CodeBlock } from "./CodeBlock";

type Tab = "steps" | "inspect" | "source" | "internals";

/**
 * The standard exhibit chrome: accent theming, timeline player, narrator,
 * playback controls, and the Steps / Inspect / Source / Internals side panel.
 * The visualization itself is rendered via the children render-prop.
 */
export function ModuleShell({
  module: mod,
  steps,
  source,
  internals,
  interval = 3200,
  children,
  extraControls,
}: {
  module: ModuleDef;
  steps: SimStep[];
  source?: SourceSample[];
  internals?: ReactNode;
  /** ms per step at 1× speed */
  interval?: number;
  children: (step: SimStep, index: number, player: Player) => ReactNode;
  /** Optional module-specific controls (scenario pickers, input editors…). */
  extraControls?: ReactNode;
}) {
  const player = usePlayer(steps.length, { interval });
  const [tab, setTab] = useState<Tab>("steps");
  const step = steps[player.index];
  const next = nextModule(mod.slug);

  const tabs: Array<{ id: Tab; label: string; hidden?: boolean }> = [
    { id: "steps", label: "Steps" },
    { id: "inspect", label: "Inspect" },
    { id: "source", label: "Source", hidden: !source?.length },
    { id: "internals", label: "Internals", hidden: !internals },
  ];

  return (
    <div
      className="flex min-h-dvh flex-col"
      style={{ "--accent": mod.accent } as React.CSSProperties}
    >
      {/* Exhibit header */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-3">
        <span
          className="flex h-9 w-9 items-center justify-center rounded-lg font-mono text-base text-black"
          style={{ background: mod.accent }}
          aria-hidden
        >
          {mod.glyph}
        </span>
        <div className="min-w-0">
          <h1 className="text-lg font-semibold leading-tight">{mod.title}</h1>
          <p className="text-xs text-muted">{mod.tagline}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {extraControls}
          {next && (
            <Link
              href={`/modules/${next.slug}`}
              className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition hover:text-foreground"
            >
              Next exhibit: {next.title} →
            </Link>
          )}
        </div>
      </header>

      {/* Stage + side panel */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="relative min-h-[420px] flex-1 overflow-hidden">
          {children(step, player.index, player)}
        </main>

        <aside className="flex w-full shrink-0 flex-col border-t border-line lg:w-[340px] lg:border-l lg:border-t-0">
          <div className="flex border-b border-line" role="tablist">
            {tabs
              .filter((t) => !t.hidden)
              .map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex-1 px-2 py-2 text-xs font-medium transition ${
                    tab === t.id
                      ? "border-b-2 text-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                  style={tab === t.id ? { borderColor: mod.accent } : undefined}
                >
                  {t.label}
                </button>
              ))}
          </div>

          <div className="max-h-[40dvh] flex-1 overflow-y-auto p-3 lg:max-h-none">
            {tab === "steps" && (
              <ol className="space-y-1">
                {steps.map((s, i) => (
                  <li key={s.id}>
                    <button
                      onClick={() => player.seek(i)}
                      className={`flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-xs transition ${
                        i === player.index
                          ? "bg-white/10 text-foreground"
                          : "text-muted hover:bg-white/5"
                      }`}
                    >
                      <span
                        className="font-mono tabular-nums"
                        style={i === player.index ? { color: mod.accent } : undefined}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>{s.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            {tab === "inspect" && <Inspector data={step.inspect} />}
            {tab === "source" && (
              <div className="space-y-3">
                {source?.map((s) => (
                  <CodeBlock key={s.title} code={s.code} language={s.language} title={s.title} />
                ))}
              </div>
            )}
            {tab === "internals" && (
              <div className="space-y-3 text-sm leading-relaxed text-foreground/85">
                {internals}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Narrator + transport */}
      <footer className="space-y-3 border-t border-line px-5 py-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={step.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Narrator text={step.narration} title={step.title} speed={player.speed} />
          </motion.div>
        </AnimatePresence>
        <PlaybackControls player={player} />
      </footer>
    </div>
  );
}
