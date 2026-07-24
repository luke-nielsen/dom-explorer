import { useState } from "react";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ------------------------------------------------------------------ */
/* Demo 1 — specificity calculator                                    */
/* ------------------------------------------------------------------ */

interface Part {
  label: string;
  add: [number, number, number];
  note: string;
}

const PARTS: Part[] = [
  { label: "#hero", add: [1, 0, 0], note: "id selector" },
  { label: ".card", add: [0, 1, 0], note: "class" },
  { label: "[href]", add: [0, 1, 0], note: "attribute" },
  { label: ":hover", add: [0, 1, 0], note: "pseudo-class" },
  { label: "div", add: [0, 0, 1], note: "type" },
  { label: "::before", add: [0, 0, 1], note: "pseudo-element" },
  { label: "*", add: [0, 0, 0], note: "universal — free" },
  { label: ":where(.x)", add: [0, 0, 0], note: "zeroed on purpose" },
];

const RIVAL = { selector: "nav .item a", spec: [0, 1, 2] as [number, number, number] };

function cmp(a: [number, number, number], b: [number, number, number]): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function SpecificityBuilder() {
  const [parts, setParts] = useState<Part[]>([]);

  const spec = parts.reduce<[number, number, number]>(
    (acc, p) => [acc[0] + p.add[0], acc[1] + p.add[1], acc[2] + p.add[2]],
    [0, 0, 0],
  );
  const selector = parts.map((p) => p.label).join("") || "∅";
  const verdict = cmp(spec, RIVAL.spec);
  const colors = ["#f472b6", "#a78bfa", "#22d3ee"];

  return (
    <div>
      <p className="mb-2 text-[13px] text-foreground/80">
        Build a selector by clicking parts. Its specificity tuple (id, class, type) updates
        live and battles the rival rule <code className="font-mono text-xs">{RIVAL.selector}</code>{" "}
        = (0,1,2).
      </p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {PARTS.map((p) => (
          <button
            key={p.label}
            onClick={() => setParts((xs) => [...xs, p])}
            title={p.note}
            className="rounded-lg border border-line px-2 py-1 font-mono text-xs hover:bg-white/5"
          >
            {p.label}
            <span className="ml-1.5 text-[9px] text-muted">
              +({p.add.join(",")})
            </span>
          </button>
        ))}
        <button
          onClick={() => setParts([])}
          className="rounded-lg border border-red-400/40 px-2 py-1 text-xs text-red-300 hover:bg-red-400/10"
        >
          reset
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-line bg-white/3 p-3">
          <div className="mb-1 text-[10px] uppercase tracking-widest text-muted">your selector</div>
          <div className="break-all font-mono text-sm" style={{ color: "var(--accent)" }}>
            {selector}
          </div>
          <div className="mt-2 flex items-center gap-1 font-mono text-2xl">
            (
            {spec.map((n, i) => (
              <span key={i}>
                <span style={{ color: colors[i] }}>{n}</span>
                {i < 2 && <span className="text-muted">,</span>}
              </span>
            ))}
            )
          </div>
          <div className="mt-1 flex gap-3 text-[10px] text-muted">
            <span style={{ color: colors[0] }}>ids</span>
            <span style={{ color: colors[1] }}>classes/attrs/pseudo-classes</span>
            <span style={{ color: colors[2] }}>types/pseudo-elements</span>
          </div>
        </div>
        <div
          className="rounded-lg border p-3"
          style={{
            borderColor:
              verdict > 0
                ? "color-mix(in srgb, var(--accent) 60%, transparent)"
                : "rgba(255,255,255,0.09)",
          }}
        >
          <div className="mb-1 text-[10px] uppercase tracking-widest text-muted">
            vs rival {RIVAL.selector} (0,1,2)
          </div>
          <div className="text-sm font-semibold">
            {parts.length === 0
              ? "Add parts to fight…"
              : verdict > 0
                ? "🏆 You win — higher tuple, compared left to right."
                : verdict < 0
                  ? "❌ Rival wins — your tuple is lower."
                  : "🤝 Exact tie — the rule that appears later in the stylesheet wins."}
          </div>
          {parts.length > 0 && (
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              {spec[0] > 0
                ? "One id beats any number of classes — that's why (1,0,0) is such a heavy hammer."
                : verdict === 0
                  ? "Ties fall through to source order: the last declaration standing wins."
                  : "No carrying between columns: (0,99,0) still loses to (1,0,0)."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 2 — selector matching cost benchmark                          */
/* ------------------------------------------------------------------ */

function buildForest(): HTMLElement {
  // ~1500 elements, 5 levels deep, detached from the document.
  const root = document.createElement("div");
  for (let i = 0; i < 60; i++) {
    const section = document.createElement("section");
    section.className = i % 2 ? "even" : "odd";
    for (let j = 0; j < 5; j++) {
      const card = document.createElement("div");
      card.className = "card";
      const inner = document.createElement("div");
      inner.className = "inner";
      const p = document.createElement("p");
      const span = document.createElement("span");
      span.className = "leaf";
      span.textContent = "x";
      p.appendChild(span);
      inner.appendChild(p);
      card.appendChild(inner);
      section.appendChild(card);
    }
    root.appendChild(section);
  }
  return root;
}

const SELECTORS = [
  { css: ".leaf", why: "class-keyed: straight to the bucket, no walking" },
  { css: "section div p span", why: "descendant chain: every span walks up its ancestors" },
  { css: "section:nth-child(odd) * span", why: "universal + structural pseudo: worst of both" },
];

function SelectorBench() {
  const [results, setResults] = useState<{ css: string; ms: number; found: number; why: string }[] | null>(null);
  const [running, setRunning] = useState(false);

  const run = () => {
    setRunning(true);
    setResults(null);
    requestAnimationFrame(() => {
      const forest = buildForest();
      const LOOPS = 100;
      const out = SELECTORS.map((s) => {
        let found = 0;
        // warm-up
        forest.querySelectorAll(s.css);
        const t0 = performance.now();
        for (let i = 0; i < LOOPS; i++) {
          found = forest.querySelectorAll(s.css).length;
        }
        const ms = (performance.now() - t0) / LOOPS;
        return { css: s.css, ms, found, why: s.why };
      });
      setResults(out);
      setRunning(false);
    });
  };

  const max = results ? Math.max(...results.map((r) => r.ms)) : 1;

  return (
    <div>
      <p className="mb-3 text-[13px] text-foreground/80">
        We build a detached tree of ~1,800 nodes, then run each selector through{" "}
        <code className="font-mono text-xs">querySelectorAll</code> 100 times and average.
        All three return the same 300 spans — at very different prices.
      </p>
      <button
        onClick={run}
        disabled={running}
        className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-50"
        style={{ background: "var(--accent)" }}
      >
        {running ? "measuring…" : "Run selector benchmark"}
      </button>
      {results && (
        <div className="mt-3 space-y-3">
          {results.map((r) => (
            <div key={r.css}>
              <div className="mb-0.5 flex items-baseline justify-between font-mono text-[11px]">
                <span style={{ color: "var(--accent)" }}>{r.css}</span>
                <span>
                  {r.ms.toFixed(3)} ms <span className="text-muted">/ query · {r.found} matches</span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.max(2, (r.ms / max) * 100)}%`,
                    background: r.ms === max ? "#fb923c" : "var(--accent)",
                  }}
                />
              </div>
              <div className="text-[10px] text-muted">{r.why}</div>
            </div>
          ))}
          <p className="text-[11px] text-muted">
            Numbers vary per machine and engine — that variance is the point: run it twice,
            try DevTools open vs closed. The *ordering* should be stable. Style-system
            matching is even faster than querySelectorAll thanks to rule buckets and bloom
            filters, but the same shape of cost applies.
          </p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson                                                             */
/* ------------------------------------------------------------------ */

export const lesson: Lesson = {
  ...lessonMeta("cssom"),
  relatedModules: ["css"],
  sections: [
    {
      kind: "text",
      heading: "From text to object model",
      body: [
        "Just as HTML becomes the DOM, CSS becomes the **CSSOM** — the CSS Object Model. Each stylesheet parses into a `CSSStyleSheet` holding a list of `CSSRule`s; each style rule carries a parsed selector and a declaration block of property–value pairs. The whole structure is scriptable: `document.styleSheets[0].cssRules[0].style.color` is a real, live read.",
        "CSS parsing is refreshingly forgiving in a different way than HTML. Where the HTML parser *repairs*, the CSS parser *skips*: a declaration it can't understand is dropped at the next semicolon, an unparsable rule at the next closing brace, and everything after continues normally. That skip-don't-die rule is why you can ship `aspect-ratio` or `text-wrap: balance` to old browsers — they discard the line and move on.",
        "The CSSOM alone knows nothing about your elements. It's a rulebook, not a verdict. Verdicts happen during **style recalculation**, when each DOM element is matched against the rulebook and every property is resolved to a computed value — the process the CSS exhibit animates step by step.",
      ],
    },
    {
      kind: "text",
      heading: "Why CSS blocks rendering",
      body: [
        "A stylesheet `<link>` in the head does not pause the HTML parser — DOM construction keeps streaming. But it does block two other things, and both matter.",
        "First, **rendering**. The browser will not paint anything styled by a still-loading stylesheet, because painting with half the rules would flash unstyled content and then reflow everything (the dreaded FOUC). So first paint waits for the render-blocking CSS. This is why inlining critical CSS and keeping stylesheets small is a classic loading optimization, and why `media=\"print\"` or `media=\"(min-width: 900px)\"` links that don't currently apply are *not* render-blocking.",
        "Second, more surprisingly, **JavaScript**. A script must be able to call `getComputedStyle` and get the right answer — so a classic script cannot execute while an earlier stylesheet is still loading. Slow CSS therefore stalls your scripts, and since a parser-blocking script stalls the HTML parser, a slow stylesheet can end up stalling *parsing* transitively. The order of tags in your head is a real performance decision.",
      ],
    },
    {
      kind: "code",
      heading: "Touching the CSSOM from script",
      language: "js",
      code: `// Read the rulebook
for (const sheet of document.styleSheets) {
  for (const rule of sheet.cssRules) {
    if (rule instanceof CSSStyleRule) {
      console.log(rule.selectorText, rule.style.cssText);
    }
  }
}

// Write to it — this restyles matching elements immediately
document.styleSheets[0].insertRule(
  ".card { outline: 2px solid hotpink }",
  0
);

// The modern, constructable way (used by many component libraries):
const sheet = new CSSStyleSheet();
sheet.replaceSync(".badge { color: rebeccapurple }");
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];`,
      caption:
        "Editing the CSSOM triggers style recalculation for affected elements — same pipeline as editing a class.",
    },
    {
      kind: "demo",
      heading: "Interactive: the specificity calculator",
      component: SpecificityBuilder,
      caption:
        "Assemble a selector from parts and watch its (id, class, type) tuple — then see whether it out-cascades the rival rule.",
    },
    {
      kind: "text",
      heading: "Specificity in practice",
      body: [
        "The tuple is compared like a version number — left column first, no carrying. `(1,0,0)` beats `(0,31,4)`. Inline `style=\"\"` attributes outrank all selectors, and `!important` sits above even that, in its own inverted layer of the cascade. When two selectors tie exactly, **source order** decides: the later rule wins.",
        "In real codebases specificity is less a scoring game than an *architecture* problem. Escalation wars — someone adds an id, someone answers with `!important` — make styles unmaintainable. The modern toolkit defuses them: `:where(...)` matches like its argument but contributes **zero** specificity, perfect for low-priority defaults; `:is(...)` takes the specificity of its most specific argument; and **cascade layers** (`@layer base, components, overrides`) let you rank whole groups of rules *before* specificity is even consulted, which is how design systems ship overridable defaults today.",
        "A practical heuristic that has aged well: aim for flat, single-class selectors (`.card-title`) for components, reserve ids for JavaScript hooks rather than styling, and treat `!important` as a code smell outside of utility frameworks that use it deliberately and consistently.",
      ],
    },
    {
      kind: "text",
      heading: "What selector matching costs",
      body: [
        "Engines match selectors **right-to-left**: for `nav .item a`, the engine starts from every `a` (the *key selector*) and walks up the ancestor chain hunting for `.item`, then `nav`. Backwards feels strange until you realize the question being asked is per-*element* — \"which rules match me?\" — and starting from the rightmost compound filters candidates immediately.",
        "Blink keeps this fast with **rule buckets**: at CSSOM build time, every rule is indexed by its key selector's id, class, tag or attribute. An element being styled only tests rules from its own buckets — a page can have 10,000 rules while each element tests a dozen. **Ancestor bloom filters** then let the engine skip most upward walks: hashes of every ancestor's id/class/tag mean \"is there possibly a `.item` above me?\" is usually answered *no* in constant time.",
        "The consequences are gentle: for normal pages, selector cost is a non-issue and readability should win. It starts to matter at scale — very large DOMs, very broad selectors (`* > *`, deep descendant chains with common rightmost elements), and hot paths like animating class toggles on a container with thousands of descendants. That's precisely what the benchmark below lets you feel.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: cheap vs expensive selectors, measured",
      component: SelectorBench,
      caption:
        "performance.now() around querySelectorAll on an ~1,800-node tree. Same result set, different algorithms — the class-keyed selector wins by an order of magnitude.",
    },
    {
      kind: "text",
      heading: "Takeaways",
      body: [
        "The CSSOM is the parsed, scriptable rulebook; computed styles are the per-element verdicts; and everything the user sees waits on render-blocking CSS. Keep critical CSS lean, mark conditional stylesheets with `media`, and remember that slow CSS silently stalls scripts too.",
        "Wield specificity deliberately: flat class selectors by default, `:where()` for zero-cost defaults, `@layer` for architecture-level ordering, ids and `!important` as rare, documented exceptions. And when a style \"mysteriously\" doesn't apply, read the cascade like the engine does — origin, layer, specificity, order — in the CSS exhibit next door, where every one of those sieves is animated.",
      ],
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt: "Which selector wins for `color` on `<a id=\"home\" class=\"link\">`: `#home { color: pink }` or `nav a.link:hover { color: violet }` (element is hovered)?",
          options: [
            "nav a.link:hover — it has more simple selectors in total",
            "#home — (1,0,0) beats (0,2,2), since the id column is compared first",
            "nav a.link:hover — pseudo-classes always win",
            "Whichever appears later in the stylesheet",
          ],
          answer: 1,
          explanation:
            "Count the tuples: #home is (1,0,0); nav a.link:hover is ids 0, class+pseudo-class 2, types 2 → (0,2,2). Comparison is columnwise from the left, so any id beats any number of classes. Source order only breaks exact ties.",
        },
        {
          prompt: "Why does a render-blocking stylesheet also delay execution of a later classic `<script>`?",
          options: [
            "Scripts and stylesheets share one download connection",
            "The script might read computed styles, so it must wait for pending CSSOMs to be ready to answer correctly",
            "The CSSOM and the JavaScript heap share memory",
            "It doesn't — scripts always run immediately",
          ],
          answer: 1,
          explanation:
            "A script could call getComputedStyle or measure layout on its first line. To guarantee correct answers, the browser holds script execution until earlier stylesheets finish. Combined with parser-blocking scripts, a slow stylesheet can transitively stall HTML parsing itself.",
        },
        {
          prompt: "Your stylesheet contains a typo: `.card { colr: red; padding: 8px }`. What happens?",
          options: [
            "The whole stylesheet is rejected",
            "The whole .card rule is dropped",
            "Only `colr: red` is dropped; padding still applies",
            "The parser throws and stops at that line",
          ],
          answer: 2,
          explanation:
            "CSS error recovery is skip-based and granular: an invalid declaration is discarded at the next semicolon while the rest of the rule survives. (An invalid *selector*, by contrast, kills its whole rule.) This forgiveness is what makes shipping cutting-edge properties safe.",
        },
        {
          prompt: "Why do engines match `nav .item a` starting from the `a`, not the `nav`?",
          options: [
            "Right-to-left matching is required by the CSS specification",
            "The question is asked per element — starting from the rightmost compound immediately filters which elements could match, and rule buckets index on it",
            "Anchors are faster to find than navs",
            "It produces different results than left-to-right",
          ],
          answer: 1,
          explanation:
            "Style recalc asks 'which rules match this element?' for each element. Keying rules by their rightmost (key) compound means an element only tests rules that could possibly apply, then verifies ancestors — usually short-circuited by the ancestor bloom filter. Left-to-right would answer the same question far more expensively.",
        },
        {
          prompt: "You want default component styles that any user class can override. Which tool is designed for exactly that?",
          options: [
            "Add !important to the defaults",
            "Use longer descendant selectors for the defaults",
            "Wrap the defaults in :where(...) or put them in an early @layer",
            "Use inline style attributes for the defaults",
          ],
          answer: 2,
          explanation:
            ":where() contributes zero specificity, so any single class outranks it; @layer ranks entire rule groups below later layers regardless of specificity. Both are purpose-built for overridable defaults — !important and inline styles do the opposite, making overrides *harder*.",
        },
      ],
    },
  ],
};
