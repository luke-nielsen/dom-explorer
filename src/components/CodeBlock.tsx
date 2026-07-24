"use client";

import { useMemo } from "react";

type Language = "html" | "css" | "js" | "ts" | "tsx" | "text";

interface Token {
  text: string;
  className: string;
}

const JS_KEYWORDS =
  /\b(const|let|var|function|return|if|else|for|while|new|class|extends|async|await|import|export|from|typeof|instanceof|this|null|undefined|true|false|try|catch|finally|throw|yield|of|in|switch|case|break|continue|default|do|delete|void|static|get|set|interface|type)\b/;

/** Ordered regex rules per language; first match wins. */
const RULES: Record<Language, Array<[RegExp, string]>> = {
  js: [
    [/\/\/[^\n]*|\/\*[\s\S]*?\*\//, "text-neutral-500 italic"],
    [/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/, "text-emerald-300"],
    [JS_KEYWORDS, "text-fuchsia-400"],
    [/\b\d+(\.\d+)?\b/, "text-amber-300"],
    [/[A-Za-z_$][\w$]*(?=\s*\()/, "text-sky-300"],
  ],
  ts: [],
  tsx: [],
  css: [
    [/\/\*[\s\S]*?\*\//, "text-neutral-500 italic"],
    [/(["'])(?:\\.|(?!\1)[^\\\n])*\1/, "text-emerald-300"],
    [/[.#]?[-\w]+(?=\s*\{)|@[-\w]+/, "text-amber-300"],
    [/[-\w]+(?=\s*:)/, "text-sky-300"],
    [/:\s*[^;{}]+/, "text-emerald-300"],
  ],
  html: [
    [/<!--[\s\S]*?-->/, "text-neutral-500 italic"],
    [/<\/?[a-zA-Z][-\w]*/, "text-fuchsia-400"],
    [/(["'])(?:\\.|(?!\1)[^\\\n])*\1/, "text-emerald-300"],
    [/[a-zA-Z-]+(?==)/, "text-sky-300"],
    [/[<>/]/, "text-fuchsia-400"],
  ],
  text: [],
};
RULES.ts = RULES.js;
RULES.tsx = RULES.js;

function tokenize(code: string, language: Language): Token[] {
  const rules = RULES[language];
  if (!rules.length) return [{ text: code, className: "" }];
  const tokens: Token[] = [];
  let rest = code;
  while (rest.length) {
    let best: { index: number; match: string; className: string } | null = null;
    for (const [re, className] of rules) {
      const m = re.exec(rest);
      if (m && (best === null || m.index < best.index)) {
        best = { index: m.index, match: m[0], className };
        if (m.index === 0) break;
      }
    }
    if (!best) {
      tokens.push({ text: rest, className: "" });
      break;
    }
    if (best.index > 0)
      tokens.push({ text: rest.slice(0, best.index), className: "" });
    tokens.push({ text: best.match, className: best.className });
    rest = rest.slice(best.index + best.match.length);
  }
  return tokens;
}

export function CodeBlock({
  code,
  language = "text",
  title,
  highlightLines = [],
}: {
  code: string;
  language?: Language;
  title?: string;
  /** 1-based line numbers to emphasize. */
  highlightLines?: number[];
}) {
  const lines = useMemo(() => {
    return code.replace(/\n$/, "").split("\n").map((line) => tokenize(line, language));
  }, [code, language]);

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-black/40">
      {title && (
        <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
          <span className="font-mono text-xs text-muted">{title}</span>
          <span className="font-mono text-[10px] uppercase text-muted/60">{language}</span>
        </div>
      )}
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed">
        {lines.map((tokens, i) => (
          <div
            key={i}
            className={`flex ${
              highlightLines.includes(i + 1) ? "bg-white/10 -mx-3 px-3" : ""
            }`}
          >
            <span className="mr-3 w-6 shrink-0 select-none text-right text-muted/40">
              {i + 1}
            </span>
            <code className="whitespace-pre">
              {tokens.map((t, j) => (
                <span key={j} className={t.className}>
                  {t.text}
                </span>
              ))}
              {tokens.length === 0 && " "}
            </code>
          </div>
        ))}
      </pre>
    </div>
  );
}
