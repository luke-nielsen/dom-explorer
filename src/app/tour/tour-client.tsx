"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import { MODULES } from "@/lib/registry";
import { Narrator } from "@/components/Narrator";

interface TourStop {
  id: string;
  heading: string;
  narration: string;
  accent: string;
  glyph: string;
  /** Exhibit to link to, if any. */
  moduleSlug?: string;
  cta?: { href: string; label: string };
}

const MODULE_NARRATION: Record<string, string> = {
  "html-parsing":
    "Every page begins as a stream of bytes. In our first hall, you'll watch the tokenizer slice that stream into tokens and the tree builder weave them into the DOM — including the remarkable error-recovery machinery that turns even broken markup into a working tree, and the streaming parser that starts building before the download finishes.",
  css:
    "Style arrives as text, too. Here you'll see stylesheets parsed into the CSSOM, watch selectors match right-to-left against the tree, and referee the cascade — origin, specificity, and source order deciding the fate of every property.",
  pipeline:
    "This is the museum's centerpiece: the critical rendering path in three dimensions. DOM and CSSOM fuse into the render tree, which flows down through layout, paint and composite. Rotate the world, follow the pulse, and learn which changes re-run which stages.",
  layout:
    "Geometry hall. The layout engine turns computed styles into boxes with real coordinates — block flow stacking, flexbox negotiating space, grid resolving tracks, and stacking contexts deciding, in 3D, who paints above whom.",
  paint:
    "Now the boxes become pictures. Watch paint commands get recorded into a display list, tiles rasterize into pixels, and finished textures ride the bus to GPU memory.",
  compositor:
    "The compositor is why scrolling feels instant even when JavaScript is busy. Explore the page as a stack of GPU layers in parallax, and see transform and opacity animations glide on while the main thread is stuck in traffic.",
  javascript:
    "Under the hood of every script: execution contexts stacking and popping, the scope chain reaching outward, closures keeping environments alive on the heap, and the garbage collector sweeping up what's no longer reachable.",
  "event-loop":
    "The heartbeat. One loop coordinates tasks, microtasks, animation frames and rendering. After this hall, setTimeout versus Promise ordering will never surprise you again.",
  "event-propagation":
    "A single click takes a journey: capturing down from the window, arriving at its target, bubbling back up. You'll see exactly what stopPropagation kills and what preventDefault spares.",
  "dom-mutations":
    "Our final hall answers the practical question: what does changing the DOM really cost? appendChild versus innerHTML, React's diffing dance, and the MutationObserver quietly batching records at microtask time.",
};

function buildStops(): TourStop[] {
  return [
    {
      id: "welcome",
      heading: "Welcome to DOM Explorer",
      accent: "#22d3ee",
      glyph: "⬢",
      narration:
        "Hello — I'm Lumen, your resident instructor. This museum is a working model of a web browser, split into ten halls. In every exhibit you can pause, step, rewind, speed up, rotate the 3D world, and click anything to inspect the data structure behind it. Let me walk you through what's ahead.",
    },
    ...MODULES.map((m) => ({
      id: m.slug,
      heading: `Exhibit ${String(m.order).padStart(2, "0")} — ${m.title}`,
      narration: MODULE_NARRATION[m.slug] ?? m.description,
      accent: m.accent,
      glyph: m.glyph,
      moduleSlug: m.slug,
    })),
    {
      id: "course",
      heading: "The Course",
      accent: "#e879f9",
      glyph: "✎",
      narration:
        "When you're ready to go deeper, the course turns these exhibits into a structured curriculum: twelve lessons with demos, quizzes and real performance experiments — from your first DOM tree to production-grade optimization.",
      cta: { href: "/learn", label: "View the syllabus" },
    },
    {
      id: "finale",
      heading: "Enjoy the museum",
      accent: "#22d3ee",
      glyph: "▶",
      narration:
        "That's the map. My advice: start at HTML Parsing and follow the pipeline in order — each hall builds on the last. I'll be narrating in every exhibit. See you inside.",
      cta: { href: "/modules/html-parsing", label: "Enter the first exhibit" },
    },
  ];
}

export function TourClient() {
  const stops = useMemo(buildStops, []);
  const [i, setI] = useState(0);
  const stop = stops[i];
  const orbRef = useRef<HTMLDivElement>(null);

  // GSAP flourish: the glyph medallion swings in on every stop change.
  useEffect(() => {
    if (!orbRef.current) return;
    gsap.fromTo(
      orbRef.current,
      { rotate: -12, scale: 0.7, opacity: 0 },
      { rotate: 0, scale: 1, opacity: 1, duration: 0.7, ease: "elastic.out(1, 0.6)" },
    );
  }, [i]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setI((v) => Math.min(stops.length - 1, v + 1));
      if (e.key === "ArrowLeft") setI((v) => Math.max(0, v - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stops.length]);

  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center px-6 py-16"
      style={{ "--accent": stop.accent } as React.CSSProperties}
    >
      {/* Progress rail */}
      <div className="mb-10 flex items-center gap-1.5" role="tablist" aria-label="Tour progress">
        {stops.map((s, j) => (
          <button
            key={s.id}
            aria-label={s.heading}
            onClick={() => setI(j)}
            className="h-1.5 rounded-full transition-all"
            style={{
              width: j === i ? 28 : 10,
              background: j <= i ? s.accent : "rgba(255,255,255,0.15)",
            }}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={stop.id}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.3 }}
          className="flex w-full max-w-2xl flex-col items-center text-center"
        >
          <div
            ref={orbRef}
            className="mb-6 flex h-24 w-24 items-center justify-center rounded-3xl font-mono text-4xl text-black glow"
            style={{ background: stop.accent }}
            aria-hidden
          >
            {stop.glyph}
          </div>
          <h1 className="text-2xl font-bold sm:text-3xl">{stop.heading}</h1>

          <div className="glass mt-6 w-full p-5 text-left">
            <Narrator text={stop.narration} speed={1.4} />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {stop.moduleSlug && (
              <Link
                href={`/modules/${stop.moduleSlug}`}
                className="rounded-xl px-5 py-2.5 text-sm font-semibold text-black transition hover:brightness-110"
                style={{ background: stop.accent }}
              >
                Visit this exhibit
              </Link>
            )}
            {stop.cta && (
              <Link
                href={stop.cta.href}
                className="rounded-xl px-5 py-2.5 text-sm font-semibold text-black transition hover:brightness-110"
                style={{ background: stop.accent }}
              >
                {stop.cta.label}
              </Link>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Transport */}
      <div className="mt-10 flex items-center gap-3">
        <button
          onClick={() => setI((v) => Math.max(0, v - 1))}
          disabled={i === 0}
          className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition hover:text-foreground disabled:opacity-30"
        >
          ← Back
        </button>
        <span className="font-mono text-xs text-muted tabular-nums">
          {i + 1} / {stops.length}
        </span>
        <button
          onClick={() => setI((v) => Math.min(stops.length - 1, v + 1))}
          disabled={i === stops.length - 1}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-30"
          style={{ background: "var(--accent)" }}
        >
          Continue →
        </button>
      </div>
      <p className="mt-3 text-[10px] text-muted/60">Tip: use ← → arrow keys</p>
    </div>
  );
}
