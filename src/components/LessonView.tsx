"use client";

import Link from "next/link";
import { LESSONS, getLesson } from "@/lib/lessons";
import { getModule } from "@/lib/registry";
import { CodeBlock } from "@/components/CodeBlock";
import { Quiz } from "@/components/Quiz";
import { RichText } from "@/components/RichText";

export function LessonView({ slug }: { slug: string }) {
  const lesson = getLesson(slug);
  if (!lesson) return null;

  const idx = LESSONS.findIndex((l) => l.slug === lesson.slug);
  const prev = LESSONS[idx - 1];
  const next = LESSONS[idx + 1];

  return (
    <div
      className="mx-auto max-w-3xl px-6 py-12"
      style={{ "--accent": lesson.accent } as React.CSSProperties}
    >
      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">
          Lesson {lesson.order} of {LESSONS.length} · {lesson.duration} min
        </p>
        <h1 className="mt-1 text-3xl font-bold" style={{ color: lesson.accent }}>
          {lesson.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{lesson.summary}</p>
      </header>

      <div className="space-y-10">
        {lesson.sections.map((section, i) => {
          switch (section.kind) {
            case "text":
              return (
                <section key={i}>
                  {section.heading && (
                    <h2 className="mb-3 text-xl font-semibold">{section.heading}</h2>
                  )}
                  <div className="space-y-3 text-[15px] leading-relaxed text-foreground/85">
                    {section.body.map((p, j) => (
                      <p key={j}>
                        <RichText text={p} />
                      </p>
                    ))}
                  </div>
                </section>
              );
            case "code":
              return (
                <section key={i}>
                  {section.heading && (
                    <h2 className="mb-3 text-xl font-semibold">{section.heading}</h2>
                  )}
                  <CodeBlock
                    code={section.code}
                    language={section.language}
                    title={section.caption}
                  />
                </section>
              );
            case "demo": {
              // Render as an element (not a call) so demos can use hooks.
              const Demo = section.component;
              return (
                <section key={i}>
                  {section.heading && (
                    <h2 className="mb-3 text-xl font-semibold">{section.heading}</h2>
                  )}
                  <div className="glass p-4">
                    <Demo />
                  </div>
                  {section.caption && (
                    <p className="mt-2 text-xs text-muted">{section.caption}</p>
                  )}
                </section>
              );
            }
            case "quiz":
              return (
                <section key={i}>
                  <h2 className="mb-3 text-xl font-semibold">
                    {section.heading ?? "Check your understanding"}
                  </h2>
                  <Quiz questions={section.questions} />
                </section>
              );
          }
        })}
      </div>

      {lesson.relatedModules.length > 0 && (
        <aside className="glass mt-12 p-5">
          <h2 className="text-sm font-semibold">Your lab for this lesson</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {lesson.relatedModules.map((modSlug) => {
              const mod = getModule(modSlug);
              return (
                <Link
                  key={modSlug}
                  href={`/modules/${modSlug}`}
                  className="rounded-lg border border-line px-3 py-1.5 text-xs transition hover:bg-white/5"
                  style={{ color: mod.accent }}
                >
                  {mod.glyph} {mod.title}
                </Link>
              );
            })}
          </div>
        </aside>
      )}

      <nav className="mt-12 flex justify-between gap-4 border-t border-line pt-6 text-sm">
        {prev ? (
          <Link
            href={`/learn/${prev.slug}`}
            className="text-muted transition hover:text-foreground"
          >
            ← {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/learn/${next.slug}`} className="text-right transition hover:accent-text">
            {next.title} →
          </Link>
        ) : (
          <Link href="/" className="text-right transition hover:accent-text">
            Back to the lobby →
          </Link>
        )}
      </nav>
    </div>
  );
}
