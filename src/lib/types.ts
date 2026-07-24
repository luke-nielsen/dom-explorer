import type { ReactNode } from "react";

/** One frame of a module's simulation timeline. */
export interface SimStep {
  /** Stable id, useful for keying animations. */
  id: string;
  /** Short label shown in the scrubber / step list. */
  title: string;
  /** What the AI instructor says while this step is on screen. */
  narration: string;
  /**
   * Snapshot of the interesting data structure at this moment
   * (token list, CSSOM fragment, call stack, …). Rendered by the Inspector.
   */
  inspect?: unknown;
  /** Optional ids of visual objects to emphasize during this step. */
  highlight?: string[];
}

export interface SourceSample {
  title: string;
  language: "html" | "css" | "js" | "ts" | "tsx" | "text";
  code: string;
}

export interface ModuleDef {
  slug: string;
  order: number;
  title: string;
  tagline: string;
  description: string;
  /** Hex accent color that themes the whole exhibit hall. */
  accent: string;
  /** Emoji glyph used in nav and cards. */
  glyph: string;
}

export interface LessonSectionText {
  kind: "text";
  heading?: string;
  /** Paragraphs; supports **bold**, *italic* and `code` spans. */
  body: string[];
}

export interface LessonSectionCode {
  kind: "code";
  heading?: string;
  language: SourceSample["language"];
  code: string;
  caption?: string;
}

export interface LessonSectionDemo {
  kind: "demo";
  heading?: string;
  /** Self-contained interactive component defined inside the lesson file. */
  component: () => ReactNode;
  caption?: string;
}

export interface QuizQuestion {
  prompt: string;
  options: string[];
  /** Index into options. */
  answer: number;
  explanation: string;
}

export interface LessonSectionQuiz {
  kind: "quiz";
  heading?: string;
  questions: QuizQuestion[];
}

export type LessonSection =
  | LessonSectionText
  | LessonSectionCode
  | LessonSectionDemo
  | LessonSectionQuiz;

export interface Lesson {
  slug: string;
  order: number;
  title: string;
  summary: string;
  /** Minutes, shown on the card. */
  duration: number;
  accent: string;
  /** Module slugs this lesson links out to as its lab / playground. */
  relatedModules: string[];
  sections: LessonSection[];
}
