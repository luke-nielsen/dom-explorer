"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import type { QuizQuestion } from "@/lib/types";
import { RichText } from "./RichText";

function Question({ q, index }: { q: QuizQuestion; index: number }) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;

  return (
    <div className="glass p-4">
      <p className="mb-3 text-sm font-medium">
        <span className="mr-2 font-mono text-xs text-muted">Q{index + 1}</span>
        <RichText text={q.prompt} />
      </p>
      <div className="space-y-2">
        {q.options.map((opt, i) => {
          const isAnswer = i === q.answer;
          const isPicked = i === picked;
          let cls = "border-line hover:bg-white/5";
          if (answered && isAnswer) cls = "border-emerald-400/60 bg-emerald-400/10";
          else if (answered && isPicked) cls = "border-red-400/60 bg-red-400/10";
          else if (answered) cls = "border-line opacity-60";
          return (
            <button
              key={i}
              disabled={answered}
              onClick={() => setPicked(i)}
              className={`block w-full rounded-lg border px-3 py-2 text-left text-sm transition ${cls}`}
            >
              <span className="mr-2 font-mono text-xs text-muted">
                {String.fromCharCode(65 + i)}
              </span>
              <RichText text={opt} />
              {answered && isAnswer && <span className="float-right">✓</span>}
              {answered && isPicked && !isAnswer && <span className="float-right">✗</span>}
            </button>
          );
        })}
      </div>
      {answered && (
        <motion.p
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-3 rounded-lg border px-3 py-2 text-sm ${
            picked === q.answer
              ? "border-emerald-400/40 text-emerald-200"
              : "border-amber-400/40 text-amber-100"
          }`}
        >
          {picked === q.answer ? "Correct. " : "Not quite. "}
          <RichText text={q.explanation} />
        </motion.p>
      )}
    </div>
  );
}

export function Quiz({ questions }: { questions: QuizQuestion[] }) {
  return (
    <div className="space-y-4">
      {questions.map((q, i) => (
        <Question key={i} q={q} index={i} />
      ))}
    </div>
  );
}
