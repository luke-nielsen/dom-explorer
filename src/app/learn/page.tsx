import type { Metadata } from "next";
import Link from "next/link";
import { LESSON_META } from "@/lib/lessons/meta";

export const metadata: Metadata = {
  title: "Course — DOM Explorer",
  description:
    "A structured course through browser internals: twelve lessons with interactive demos, quizzes and performance experiments.",
};

export default function LearnPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted">
        Guided learning
      </p>
      <h1 className="mt-1 text-3xl font-bold">The Course</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
        Twelve lessons from &ldquo;what is a browser&rdquo; to production-grade
        optimization. Each lesson mixes prose, interactive demos, quizzes and
        experiments — and links into the museum&rsquo;s exhibits as your lab.
      </p>

      <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LESSON_META.map((lesson) => (
          <li key={lesson.slug}>
            <Link
              href={`/learn/${lesson.slug}`}
              className="glass group block h-full p-5 transition hover:border-white/25"
              style={{ "--accent": lesson.accent } as React.CSSProperties}
            >
              <div className="flex items-baseline justify-between">
                <span
                  className="font-mono text-xs font-bold"
                  style={{ color: lesson.accent }}
                >
                  {String(lesson.order).padStart(2, "0")}
                </span>
                <span className="text-[10px] text-muted">{lesson.duration} min</span>
              </div>
              <h2 className="mt-2 font-semibold group-hover:accent-text">
                {lesson.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {lesson.summary}
              </p>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
