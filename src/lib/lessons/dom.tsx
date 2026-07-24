import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ------------------------------------------------------------------ */
/* Demo 1 — type HTML, watch the parsed tree (DOMParser)              */
/* ------------------------------------------------------------------ */

interface PlainNode {
  name: string;
  type: "element" | "text" | "comment";
  attrs?: string;
  children: PlainNode[];
}

function toPlain(node: Node): PlainNode | null {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent ?? "").trim();
    if (!text) return null;
    return { name: `“${text.length > 24 ? text.slice(0, 24) + "…" : text}”`, type: "text", children: [] };
  }
  if (node.nodeType === Node.COMMENT_NODE) {
    return { name: `<!-- ${node.textContent ?? ""} -->`, type: "comment", children: [] };
  }
  if (node.nodeType === Node.ELEMENT_NODE) {
    const el = node as Element;
    const attrs = Array.from(el.attributes)
      .map((a) => `${a.name}="${a.value}"`)
      .join(" ");
    return {
      name: el.tagName.toLowerCase(),
      type: "element",
      attrs: attrs || undefined,
      children: Array.from(el.childNodes)
        .map(toPlain)
        .filter((c): c is PlainNode => c !== null),
    };
  }
  return null;
}

function PlainNodeView({ node, depth }: { node: PlainNode; depth: number }) {
  return (
    <div style={{ paddingLeft: depth * 14 }}>
      <div className="flex items-center gap-1 py-px">
        {depth > 0 && <span className="text-[10px] text-muted">└</span>}
        <span
          className="rounded border px-1 py-px font-mono text-[11px]"
          style={{
            borderColor:
              node.type === "element"
                ? "color-mix(in srgb, var(--accent) 45%, transparent)"
                : "rgba(255,255,255,0.1)",
            color:
              node.type === "element"
                ? "var(--accent)"
                : node.type === "comment"
                  ? "var(--muted)"
                  : "var(--foreground)",
          }}
        >
          {node.type === "element" ? `<${node.name}${node.attrs ? " " + node.attrs : ""}>` : node.name}
        </span>
      </div>
      {node.children.map((c, i) => (
        <PlainNodeView key={i} node={c} depth={depth + 1} />
      ))}
    </div>
  );
}

const DEFAULT_HTML = `<article>
  <h2>Hello</h2>
  <p>Some <em>rich</em> text
  <div>Where will I land?</div>
</article>`;

const emptySubscribe = () => () => {};

function LiveTreeDemo() {
  const [html, setHtml] = useState(DEFAULT_HTML);
  // true on the client, false during server prerender (DOMParser is browser-only).
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const tree = useMemo(() => {
    if (!isClient) return null;
    const doc = new DOMParser().parseFromString(html, "text/html");
    return toPlain(doc.body);
  }, [html, isClient]);

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div>
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted">
          HTML source (edit me)
        </div>
        <textarea
          value={html}
          onChange={(e) => setHtml(e.target.value)}
          spellCheck={false}
          rows={9}
          className="w-full resize-y rounded-lg border border-line bg-black/30 p-2 font-mono text-xs leading-relaxed outline-none focus:border-white/30"
        />
        <p className="mt-1 text-[11px] text-muted">
          Try breaking it: leave the `&lt;p&gt;` unclosed before the `&lt;div&gt;` (already done —
          look where the div landed), or type `&lt;td&gt;hi&lt;/td&gt;` on its own.
        </p>
      </div>
      <div>
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted">
          Parsed DOM (via DOMParser)
        </div>
        <div className="min-h-[120px] rounded-lg border border-line bg-black/30 p-2">
          {tree ? (
            <PlainNodeView node={{ ...tree, name: "body" }} depth={0} />
          ) : (
            <span className="text-xs text-muted">parsing…</span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 2 — live vs static collections                                */
/* ------------------------------------------------------------------ */

function LiveVsStaticDemo() {
  const listRef = useRef<HTMLUListElement>(null);
  const [items, setItems] = useState(["Alpha", "Beta", "Gamma"]);
  const [live, setLive] = useState<HTMLCollectionOf<HTMLLIElement> | null>(null);
  const [frozen, setFrozen] = useState<NodeListOf<HTMLLIElement> | null>(null);

  const capture = () => {
    const ul = listRef.current;
    if (!ul) return;
    setLive(ul.getElementsByTagName("li"));
    setFrozen(ul.querySelectorAll("li"));
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <button
          onClick={capture}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black"
          style={{ background: "var(--accent)" }}
        >
          1 · Capture both collections
        </button>
        <button
          onClick={() => setItems((xs) => [...xs, `Item ${xs.length + 1}`])}
          className="rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5"
        >
          2 · Add &lt;li&gt;
        </button>
        <button
          onClick={() => setItems((xs) => xs.slice(0, -1))}
          className="rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5"
        >
          Remove &lt;li&gt;
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <ul ref={listRef} className="space-y-1 rounded-lg border border-line bg-black/30 p-2">
          {items.map((it, i) => (
            <li key={i} className="rounded border border-line bg-white/3 px-2 py-1 font-mono text-xs">
              {it}
            </li>
          ))}
          {items.length === 0 && <li className="px-2 py-1 text-xs italic text-muted">empty list</li>}
        </ul>
        <div className="space-y-2">
          <div className="rounded-lg border border-line bg-white/3 p-2 font-mono text-xs">
            <div className="text-[10px] uppercase tracking-wide text-muted">
              live · getElementsByTagName(&quot;li&quot;)
            </div>
            <div className="mt-1 text-lg" style={{ color: "var(--accent)" }}>
              .length = {live ? live.length : "—"}
            </div>
            <div className="text-[10px] text-emerald-300">tracks the tree automatically</div>
          </div>
          <div className="rounded-lg border border-line bg-white/3 p-2 font-mono text-xs">
            <div className="text-[10px] uppercase tracking-wide text-muted">
              static · querySelectorAll(&quot;li&quot;)
            </div>
            <div className="mt-1 text-lg text-orange-300">.length = {frozen ? frozen.length : "—"}</div>
            <div className="text-[10px] text-orange-300/80">
              a snapshot from the moment you captured
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 3 — DOM construction benchmark                                */
/* ------------------------------------------------------------------ */

function BuildBenchmark() {
  const [n, setN] = useState(2000);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<{ label: string; ms: number; note: string }[] | null>(null);

  const run = () => {
    setRunning(true);
    setResults(null);
    // Yield one frame so the button can re-render before we block.
    requestAnimationFrame(() => {
      const best = (fn: () => void, runs = 3) => {
        const times: number[] = [];
        for (let i = 0; i < runs; i++) {
          const t0 = performance.now();
          fn();
          times.push(performance.now() - t0);
        }
        return Math.min(...times);
      };

      const viaInnerHTML = best(() => {
        const host = document.createElement("div");
        let s = "";
        for (let i = 0; i < n; i++) s += `<div class="row"><span>row ${i}</span></div>`;
        host.innerHTML = s;
      });

      const viaCreate = best(() => {
        const host = document.createElement("div");
        const frag = document.createDocumentFragment();
        for (let i = 0; i < n; i++) {
          const row = document.createElement("div");
          row.className = "row";
          const span = document.createElement("span");
          span.textContent = `row ${i}`;
          row.appendChild(span);
          frag.appendChild(row);
        }
        host.appendChild(frag);
      });

      const nAppend = Math.min(n, 400); // quadratic — keep it survivable
      const viaAppendHTML = best(() => {
        const host = document.createElement("div");
        for (let i = 0; i < nAppend; i++) {
          host.innerHTML += `<div class="row"><span>row ${i}</span></div>`;
        }
      }, 1);

      setResults([
        { label: `innerHTML once (${n} rows)`, ms: viaInnerHTML, note: "one parse, one tree splice" },
        { label: `createElement loop (${n} rows)`, ms: viaCreate, note: "explicit nodes into a fragment" },
        {
          label: `innerHTML += in a loop (${nAppend} rows!)`,
          ms: viaAppendHTML,
          note: "re-serializes + re-parses everything each iteration — O(n²)",
        },
      ]);
      setRunning(false);
    });
  };

  const max = results ? Math.max(...results.map((r) => r.ms)) : 1;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-muted">
          rows:
          <input
            type="range"
            min={500}
            max={8000}
            step={500}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            style={{ color: "var(--accent)" }}
            className="accent-current"
          />
          <span className="w-12 font-mono text-foreground">{n}</span>
        </label>
        <button
          onClick={run}
          disabled={running}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-50"
          style={{ background: "var(--accent)" }}
        >
          {running ? "measuring…" : "Run benchmark"}
        </button>
      </div>
      {results && (
        <div className="space-y-2">
          {results.map((r) => (
            <div key={r.label}>
              <div className="mb-0.5 flex items-baseline justify-between font-mono text-[11px]">
                <span>{r.label}</span>
                <span style={{ color: "var(--accent)" }}>{r.ms.toFixed(1)} ms</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.max(2, (r.ms / max) * 100)}%`,
                    background: r.label.includes("+=") ? "#fb923c" : "var(--accent)",
                  }}
                />
              </div>
              <div className="text-[10px] text-muted">{r.note}</div>
            </div>
          ))}
          <p className="pt-1 text-[11px] text-muted">
            All builds happen in <em>detached</em> trees — this measures parsing and DOM
            construction only, no layout or paint. Note the third bar built a fraction of the
            rows and still lost.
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
  ...lessonMeta("dom"),
  relatedModules: ["html-parsing", "dom-mutations"],
  sections: [
    {
      kind: "text",
      heading: "A tree that's alive",
      body: [
        "When the HTML parser finishes with your markup, what remains in memory is the **Document Object Model**: a tree of objects, one per meaningful piece of the document. `document` is the root; below it hang the doctype and the `<html>` element; below that, the whole nested structure of your page.",
        "The crucial word is *live*. The DOM is not a report generated once — it is the page's working state. When JavaScript calls `element.remove()`, a node really is unlinked from the tree, and the rendering pipeline notices. When the user types into an input, the DOM's state changes. Frameworks like React are, at bottom, elaborate machines for deciding *which minimal set of DOM mutations* to perform.",
        "It's equally important to know what the DOM is **not**. It is not your HTML file (that's just the recipe — more on the differences below). It's not what you see on screen either: the render tree, layout geometry and painted pixels are separate, derived structures that live further down the pipeline. Elements with `display:none` sit in the DOM happily while producing no pixels at all.",
      ],
    },
    {
      kind: "text",
      heading: "Nodes vs elements",
      body: [
        "Everything in the tree is a **Node**, but not every node is an **Element**. Elements are the tag-shaped nodes — `<div>`, `<p>`, `<a>` — instances of `Element` and usually of a specific subclass like `HTMLAnchorElement` (which is why `a.href` exists but `div.href` doesn't).",
        "Around them live other node types: **Text nodes** hold every run of characters — including the whitespace between your tags. **Comment nodes** keep your `<!-- notes -->` in the tree (frameworks sometimes use them as invisible markers). The **Document** node is the entry point, and **DocumentFragment** is a lightweight off-tree container that's perfect for batch-building.",
        "This distinction leaks into the API: `node.childNodes` returns *all* child nodes including text and comments, while `element.children` returns only elements. A `<ul>` written across several lines has more child *nodes* than child *elements* — the newlines between `<li>`s are text nodes. Forgetting this is a classic source of off-by-one bugs.",
      ],
    },
    {
      kind: "code",
      heading: "The node types you'll actually meet",
      language: "js",
      code: `document.body.nodeType        // 1  → Node.ELEMENT_NODE
document.createTextNode("hi") // 3  → Node.TEXT_NODE
document.createComment("x")   // 8  → Node.COMMENT_NODE
document.nodeType             // 9  → Node.DOCUMENT_NODE
new DocumentFragment()        // 11 → Node.DOCUMENT_FRAGMENT_NODE

// childNodes vs children:
// <ul>\\n  <li>A</li>\\n  <li>B</li>\\n</ul>
ul.childNodes.length  // 5 (text, li, text, li, text)
ul.children.length    // 2 (just the elements)`,
    },
    {
      kind: "demo",
      heading: "Interactive: watch HTML become a tree",
      component: LiveTreeDemo,
      caption:
        "Your markup, parsed live with DOMParser — the same parser class the browser uses for documents. Notice the repairs: the unclosed <p> is auto-closed before the <div>.",
    },
    {
      kind: "text",
      heading: "The DOM as API surface",
      body: [
        "The DOM began life as a language-neutral object model, which explains some of its verbosity (`document.createElement`, `parentNode.insertBefore`). Today it is effectively *the* API of the web platform: reading (`querySelector`, `textContent`, `getAttribute`), writing (`append`, `remove`, `replaceChildren`, `classList`), and observing (`MutationObserver`, `addEventListener`).",
        "Two mental models help. First: **selectors are queries, references are handles**. `document.querySelector('.card')` runs a fresh search each call; holding the returned element in a variable is free. Query once, keep the handle. Second: **reads can be expensive too**. Innocent-looking properties like `offsetWidth` or `getBoundingClientRect()` may force the engine to run layout *right now* if styles changed since the last frame — the infamous forced synchronous layout. The DOM Mutations hall measures this live.",
        "Modern additions have smoothed the rough edges: `element.closest()` walks up for you, `replaceChildren()` swaps a subtree in one call, `insertAdjacentHTML()` parses fragments without nuking siblings, and `template` elements give you inert DOM to clone. The verbose old core remains underneath — and it's what every framework compiles down to.",
      ],
    },
    {
      kind: "text",
      heading: "Live vs static collections",
      body: [
        "Some DOM collections are **live views** that keep reflecting the tree, others are **static snapshots** frozen at query time. `getElementsByTagName`, `getElementsByClassName` and `element.children` return live `HTMLCollection`s. `querySelectorAll` returns a *static* `NodeList`. (`childNodes` is the awkward exception: a NodeList that *is* live.)",
        "Live collections are implemented lazily with caches keyed on a document-wide version counter, so they're cheap — but they have a famous footgun: iterating a live collection *while mutating the tree in ways that change its membership* shifts the collection under your feet. The classic bug: `for (let i = 0; i < divs.length; i++) divs[i].remove()` on a live collection skips every other element, because each removal reindexes the collection while `i` marches on.",
        "Rule of thumb: use `querySelectorAll` (static) when you plan to mutate; treat live collections as auto-updating *views* you read, not lists you iterate destructively. The demo below lets you watch the two diverge in real time.",
      ],
    },
    {
      kind: "demo",
      heading: "Interactive: one list, two collections",
      component: LiveVsStaticDemo,
      caption:
        "Capture both collections, then add and remove items. The live HTMLCollection tracks every change; the static NodeList stays frozen at capture time.",
    },
    {
      kind: "text",
      heading: "The DOM is not your HTML source",
      body: [
        "Open *view-source* and the Elements panel side by side and you're looking at two different artifacts. View-source shows the bytes the server sent. The Elements panel shows the **current DOM** — after parser repairs, after scripts have run, after every user interaction. On a React app the source is nearly empty while the DOM holds thousands of nodes.",
        "Even with JavaScript disabled the two diverge, because the parser *normalizes*: it invents `<html>`, `<head>` and `<body>` if missing, auto-closes `<p>` before block elements, silently inserts `<tbody>` between `<table>` and `<tr>` (breaking the naive selector `table > tr` forever), and relocates content that appears in illegal places. The HTML Parsing hall shows each of these repairs step by step.",
        "So when something looks wrong: **debug the DOM, not the source**. The DOM is the truth the rendering pipeline consumes. The source is merely the suggestion it was built from.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: what does building 2,000 nodes cost?",
      component: BuildBenchmark,
      caption:
        "A real micro-benchmark with performance.now(): one-shot innerHTML vs a createElement loop vs the quadratic innerHTML += anti-pattern. Drag the slider and re-run.",
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt:
            "`<ul>` is written with each `<li>` on its own indented line. Why is `ul.childNodes.length` larger than `ul.children.length`?",
          options: [
            "childNodes includes the `<ul>` itself",
            "The indentation newlines are text nodes, and childNodes includes text nodes",
            "children only counts nodes with an id attribute",
            "childNodes double-counts elements with attributes",
          ],
          answer: 1,
          explanation:
            "Whitespace between tags becomes real Text nodes in the DOM. `childNodes` includes every node type; `children` filters to elements only. This is the most common way the distinction bites in practice.",
        },
        {
          prompt:
            "You run `const divs = document.getElementsByTagName('div')` and then remove every other div from the page. What is true of `divs`?",
          options: [
            "It still contains all the original divs — collections are snapshots",
            "It's now invalid and throws when accessed",
            "Its length shrank automatically — it's a live collection reflecting the tree",
            "It contains the removed divs but with parentNode set to null",
          ],
          answer: 2,
          explanation:
            "getElementsByTagName returns a live HTMLCollection: a view over the tree, not a copy of it. That's also why destructively iterating one by index skips elements. querySelectorAll would have given a static snapshot instead.",
        },
        {
          prompt:
            "Your server sends `<table><tr><td>Hi</td></tr></table>`, but the CSS selector `table > tr` matches nothing. Why?",
          options: [
            "tr elements can't be selected with child combinators",
            "The parser inserted an implicit <tbody>, so the tr is not a direct child of the table",
            "The table was removed from the render tree",
            "Selectors don't work on parser-repaired elements",
          ],
          answer: 1,
          explanation:
            "HTML's tree builder inserts <tbody> between <table> and <tr> during parsing — a normalization that exists in the DOM but not in your source. Debug the DOM, not the source: the Elements panel would show the tbody immediately.",
        },
        {
          prompt: "Why was `innerHTML +=` in a loop by far the slowest in the benchmark?",
          options: [
            "String concatenation is slow in JavaScript",
            "Each `+=` serializes the container's entire current DOM to a string, then re-parses and rebuilds all of it, making the loop quadratic",
            "innerHTML forces a layout on every assignment",
            "The browser rate-limits innerHTML for security reasons",
          ],
          answer: 1,
          explanation:
            "`el.innerHTML += x` means read-serialize everything, append the string, throw away every existing node (with their listeners!), and re-parse the whole thing — per iteration. n iterations touch O(n²) nodes. One innerHTML assignment or a DocumentFragment of createElement calls stays linear.",
        },
        {
          prompt: "An element has `display:none`. Which statement is correct?",
          options: [
            "It is removed from the DOM until displayed again",
            "It stays in the DOM, is queryable and mutable, but generates no box in the render tree",
            "It stays in the DOM but its children are removed",
            "It moves into a special hidden document",
          ],
          answer: 1,
          explanation:
            "display:none affects the *render tree*, not the DOM. The element remains fully present for querySelector, event listeners and mutations — it simply produces no box, so layout and paint never see it. The Pipeline exhibit shows exactly where it drops out.",
        },
      ],
    },
  ],
};
