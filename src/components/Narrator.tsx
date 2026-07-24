"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

/**
 * Lumen — the resident AI instructor. Types out the narration for the
 * current step; speed scales with the exhibit playback speed.
 */
export function Narrator({
  text,
  title,
  speed = 1,
}: {
  text: string;
  title?: string;
  speed?: number;
}) {
  const [shown, setShown] = useState("");
  const frame = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setShown("");
    let i = 0;
    frame.current = setInterval(() => {
      i += 2;
      setShown(text.slice(0, i));
      if (i >= text.length && frame.current) clearInterval(frame.current);
    }, 16 / speed);
    return () => {
      if (frame.current) clearInterval(frame.current);
    };
  }, [text, speed]);

  const done = shown.length >= text.length;

  return (
    <div className="flex items-start gap-3">
      <motion.div
        aria-hidden
        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line"
        style={{ boxShadow: "0 0 18px -4px var(--accent)" }}
        animate={{ scale: done ? 1 : [1, 1.08, 1] }}
        transition={{ repeat: done ? 0 : Infinity, duration: 1.2 }}
      >
        <div
          className="h-4 w-4 rounded-full"
          style={{
            background:
              "radial-gradient(circle at 35% 35%, #fff, var(--accent) 60%, transparent)",
          }}
        />
      </motion.div>
      <div className="min-w-0">
        <div className="mb-0.5 flex items-baseline gap-2">
          <span className="text-xs font-semibold uppercase tracking-widest accent-text">
            Lumen
          </span>
          {title && <span className="truncate text-xs text-muted">{title}</span>}
        </div>
        <p
          className={`text-sm leading-relaxed text-foreground/90 ${done ? "" : "caret"}`}
          aria-live="polite"
        >
          {shown}
        </p>
      </div>
    </div>
  );
}
