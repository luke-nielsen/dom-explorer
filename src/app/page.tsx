import Link from "next/link";
import { MODULES } from "@/lib/registry";
import { LESSON_META } from "@/lib/lessons/meta";
import { HeroScene } from "@/components/HeroScene";

export default function Home() {
  return (
    <div>
      {/* Hero */}
      <section className="relative flex min-h-[88dvh] items-center overflow-hidden">
        <HeroScene />
        <div className="relative z-10 mx-auto w-full max-w-5xl px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-300">
            An interactive museum of browser internals
          </p>
          <h1 className="mt-3 max-w-2xl text-5xl font-bold leading-tight sm:text-6xl">
            See how the browser{" "}
            <span className="bg-gradient-to-r from-cyan-300 via-violet-300 to-pink-300 bg-clip-text text-transparent">
              actually works
            </span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Ten interactive exhibits animate every stage between raw HTML and
            pixels on your screen — parsing, the CSSOM, layout, paint,
            compositing, the JavaScript engine and the event loop. Pause, step,
            rewind, rotate, and inspect every data structure.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/tour"
              className="rounded-xl bg-cyan-300 px-5 py-2.5 text-sm font-semibold text-black transition hover:brightness-110"
            >
              ▶ Start the guided tour
            </Link>
            <Link
              href="/modules/html-parsing"
              className="rounded-xl border border-line px-5 py-2.5 text-sm transition hover:bg-white/5"
            >
              Browse the exhibits
            </Link>
            <Link
              href="/learn"
              className="rounded-xl border border-line px-5 py-2.5 text-sm transition hover:bg-white/5"
            >
              Take the course
            </Link>
          </div>
        </div>
      </section>

      {/* Exhibits */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <h2 className="text-xl font-semibold">The Exhibits</h2>
        <p className="mt-1 text-sm text-muted">
          Follow them in order for the full pipeline story, or wander freely.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => (
            <Link
              key={m.slug}
              href={`/modules/${m.slug}`}
              className="glass group relative overflow-hidden p-5 transition hover:border-white/25"
            >
              <div
                className="absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-15 blur-2xl transition group-hover:opacity-30"
                style={{ background: m.accent }}
              />
              <div className="flex items-center gap-3">
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-lg font-mono text-sm text-black"
                  style={{ background: m.accent }}
                >
                  {m.glyph}
                </span>
                <div>
                  <span className="font-mono text-[10px] text-muted">
                    Exhibit {String(m.order).padStart(2, "0")}
                  </span>
                  <h3 className="font-semibold leading-tight">{m.title}</h3>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">{m.tagline}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Course strip */}
      <section className="border-t border-line bg-black/20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-10">
          <div>
            <h2 className="text-xl font-semibold">A structured course, too</h2>
            <p className="mt-1 max-w-lg text-sm text-muted">
              {LESSON_META.length} lessons with demos, quizzes and performance
              experiments — from your first DOM tree to production optimization.
            </p>
          </div>
          <Link
            href="/learn"
            className="rounded-xl border border-line px-5 py-2.5 text-sm transition hover:bg-white/5"
          >
            View the syllabus →
          </Link>
        </div>
      </section>
    </div>
  );
}
