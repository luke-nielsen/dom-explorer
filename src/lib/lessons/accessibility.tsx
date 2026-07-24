import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ================================================================== */
/* Demo 1 — DOM tree vs accessibility tree                             */
/* ================================================================== */

interface A11yNode {
  role: string;
  name?: string;
  states?: string[];
  generic?: boolean;
}

const SEMANTIC_DOM = [
  { depth: 0, tag: "<form>" },
  { depth: 1, tag: "<label for=name>", text: "Your name" },
  { depth: 1, tag: "<input id=name>" },
  { depth: 1, tag: "<label for=news>", text: "Subscribe" },
  { depth: 1, tag: "<input id=news type=checkbox>" },
  { depth: 1, tag: "<button>", text: "Sign up" },
];

const SOUP_DOM = [
  { depth: 0, tag: "<div class=form>" },
  { depth: 1, tag: "<div class=lbl>", text: "Your name" },
  { depth: 1, tag: "<div class=input contenteditable>" },
  { depth: 1, tag: "<div class=lbl>", text: "Subscribe" },
  { depth: 1, tag: "<div class=check onclick=…>" },
  { depth: 1, tag: "<div class=btn onclick=…>", text: "Sign up" },
];

const SEMANTIC_A11Y: A11yNode[] = [
  { role: "form" },
  { role: "textbox", name: "Your name", states: ["focusable", "editable"] },
  { role: "checkbox", name: "Subscribe", states: ["focusable", "checked=false"] },
  { role: "button", name: "Sign up", states: ["focusable"] },
];

const SOUP_A11Y: A11yNode[] = [
  { role: "generic", generic: true },
  { role: "generic", name: undefined, generic: true },
  { role: "generic", states: ["editable?"], generic: true },
  { role: "generic", generic: true },
  { role: "generic", generic: true },
  { role: "generic", name: undefined, generic: true },
];

function TreeCompareDemo() {
  const [soup, setSoup] = useState(false);
  const dom = soup ? SOUP_DOM : SEMANTIC_DOM;
  const a11y = soup ? SOUP_A11Y : SEMANTIC_A11Y;

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <button
          onClick={() => setSoup(false)}
          className={`rounded-lg border px-3 py-1.5 text-xs transition ${
            !soup ? "border-transparent text-black" : "border-line text-muted hover:bg-white/5"
          }`}
          style={!soup ? { background: "var(--accent)" } : undefined}
        >
          Semantic HTML
        </button>
        <button
          onClick={() => setSoup(true)}
          className={`rounded-lg border px-3 py-1.5 text-xs transition ${
            soup ? "border-transparent text-black" : "border-line text-muted hover:bg-white/5"
          }`}
          style={soup ? { background: "var(--accent)" } : undefined}
        >
          Div soup
        </button>
        <span className="ml-auto text-xs text-muted">
          same pixels · very different tree →
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-black/20 p-3">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
            DOM tree
          </div>
          {dom.map((n, i) => (
            <div
              key={i}
              className="font-mono text-[11px] leading-relaxed"
              style={{ paddingLeft: n.depth * 14 }}
            >
              <span className="text-foreground/90">{n.tag}</span>
              {n.text && <span className="text-muted"> “{n.text}”</span>}
            </div>
          ))}
        </div>
        <div className="rounded-lg border border-line bg-black/20 p-3">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
            Accessibility tree (what a screen reader gets)
          </div>
          <AnimatePresence mode="popLayout">
            {a11y.map((n, i) => (
              <motion.div
                key={`${soup}-${i}`}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="mb-1 flex flex-wrap items-baseline gap-1.5 font-mono text-[11px]"
              >
                <span
                  className={
                    n.generic ? "text-muted/60" : "font-semibold accent-text"
                  }
                >
                  {n.role}
                </span>
                {n.name ? (
                  <span className="text-foreground/90">“{n.name}”</span>
                ) : (
                  <span className="italic text-muted/50">(no name)</span>
                )}
                {n.states?.map((s) => (
                  <span
                    key={s}
                    className="rounded bg-white/10 px-1 text-[9px] text-muted"
                  >
                    {s}
                  </span>
                ))}
              </motion.div>
            ))}
          </AnimatePresence>
          {soup && (
            <p className="mt-2 text-[11px] leading-snug text-red-300">
              A screen-reader user hears: “generic… generic… generic”. No
              roles, no names, no states, nothing focusable. The form is
              functionally invisible.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Demo 2 — keyboard-only challenge                                    */
/* ================================================================== */

function KeyboardChallengeDemo() {
  const [soup, setSoup] = useState(false);
  const [tabCount, setTabCount] = useState(0);
  const [focused, setFocused] = useState<string | null>(null);
  const [visited, setVisited] = useState<string[]>([]);
  const [done, setDone] = useState<null | { tabs: number; ms: number }>(null);
  const [mouseUsed, setMouseUsed] = useState(false);
  const startRef = useRef<number | null>(null);

  const reset = (toSoup: boolean) => {
    setSoup(toSoup);
    setTabCount(0);
    setFocused(null);
    setVisited([]);
    setDone(null);
    setMouseUsed(false);
    startRef.current = null;
  };

  const onFocusItem = (id: string) => {
    setFocused(id);
    setVisited((v) => (v.includes(id) ? v : [...v, id]));
  };

  const finish = (viaKeyboard: boolean) => {
    if (done) return;
    if (!viaKeyboard) {
      setMouseUsed(true);
      return;
    }
    setDone({
      tabs: tabCount,
      ms: startRef.current ? Math.round(performance.now() - startRef.current) : 0,
    });
  };

  const controls: Array<{ id: string; label: string }> = [
    { id: "name", label: "Name" },
    { id: "email", label: "Email" },
    { id: "plan", label: "Plan: Pro" },
  ];

  const itemClass = (id: string) =>
    `rounded-md border px-2 py-1 text-xs transition ${
      focused === id
        ? "border-transparent text-black"
        : "border-line text-foreground/90"
    }`;

  return (
    <div
      onKeyDownCapture={(e) => {
        if (e.key === "Tab") {
          if (startRef.current === null) startRef.current = performance.now();
          setTabCount((c) => c + 1);
        }
      }}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => reset(false)}
          className={`rounded-lg border px-3 py-1.5 text-xs transition ${
            !soup ? "border-transparent text-black" : "border-line text-muted hover:bg-white/5"
          }`}
          style={!soup ? { background: "var(--accent)" } : undefined}
        >
          Semantic controls
        </button>
        <button
          onClick={() => reset(true)}
          className={`rounded-lg border px-3 py-1.5 text-xs transition ${
            soup ? "border-transparent text-black" : "border-line text-muted hover:bg-white/5"
          }`}
          style={soup ? { background: "var(--accent)" } : undefined}
        >
          Div-soup controls
        </button>
        <button
          onClick={() => reset(soup)}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:bg-white/5"
        >
          Reset
        </button>
      </div>

      <p className="mb-3 text-xs text-muted">
        <strong className="text-foreground">Challenge:</strong> click once
        below to give the demo focus, then use{" "}
        <code className="rounded bg-white/10 px-1">Tab</code> /{" "}
        <code className="rounded bg-white/10 px-1">Shift+Tab</code> and{" "}
        <code className="rounded bg-white/10 px-1">Enter</code> only —{" "}
        <em>no mouse</em> — to reach and press <strong>Save</strong>. Optimal:
        4 Tabs.
      </p>

      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-[220px] flex-1 space-y-2 rounded-lg border border-line bg-black/20 p-3">
          {controls.map((c) =>
            soup ? (
              // div-soup: not focusable, keyboard users can't reach anything
              <div key={c.id} className={itemClass(c.id)}>
                {c.label} <span className="text-muted">(div)</span>
              </div>
            ) : (
              <button
                key={c.id}
                onFocus={() => onFocusItem(c.id)}
                className={itemClass(c.id)}
                style={
                  focused === c.id ? { background: "var(--accent)" } : undefined
                }
              >
                {c.label}
              </button>
            ),
          )}
          {soup ? (
            <div
              className={itemClass("save")}
              onClick={() => finish(false)}
            >
              Save <span className="text-muted">(div onclick)</span>
            </div>
          ) : (
            <button
              onFocus={() => onFocusItem("save")}
              onClick={(e) => finish(e.detail === 0)}
              className={itemClass("save")}
              style={
                focused === "save" ? { background: "var(--accent)" } : undefined
              }
            >
              Save
            </button>
          )}
        </div>

        <div className="w-52 space-y-1.5 rounded-lg border border-line bg-black/20 p-3 font-mono text-[11px]">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            Scoreboard (real focus events)
          </div>
          <div>
            Tab presses: <span className="accent-text">{tabCount}</span>
          </div>
          <div>
            Focus stops visited:{" "}
            <span className="accent-text">{visited.length}</span>
            {soup && <span className="text-red-300"> (unreachable!)</span>}
          </div>
          <div>
            Reachable by keyboard:{" "}
            <span className={soup ? "text-red-300" : "accent-text"}>
              {soup ? "0 of 4" : "4 of 4"}
            </span>
          </div>
          {done && (
            <div className="mt-1 rounded bg-white/10 p-1.5 text-emerald-300">
              ✓ Saved via keyboard in {done.tabs} Tabs, {done.ms} ms
              {done.tabs <= 4 ? " — perfect run!" : ""}
            </div>
          )}
          {mouseUsed && (
            <div className="mt-1 rounded bg-red-400/15 p-1.5 text-red-300">
              You clicked with the mouse. A keyboard or screen-reader user
              could not do that — {soup ? "and in div-soup mode they have no other way in." : "try Tab + Enter."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Lesson                                                              */
/* ================================================================== */

export const lesson: Lesson = {
  ...lessonMeta("accessibility"),
  relatedModules: ["html-parsing", "dom-mutations"],
  sections: [
    {
      kind: "text",
      heading: "The tree you never see",
      body: [
        "You already know the browser derives multiple trees from your markup: the DOM tree from parsing, and the render tree for layout and paint. There is a third derived tree, built in parallel with the render tree: the **accessibility tree**. It is the browser's answer to a different question — not *“what should this look like?”* but *“what is this, what is it called, and what can you do with it?”*",
        "Each node in the accessibility tree is an *accessible object* with three key pieces of data: a **role** (button, textbox, heading, list…), a **name** (the label a user hears, e.g. “Sign up”), and a set of **states and properties** (focusable, checked, expanded, disabled…). Assistive technologies — screen readers like VoiceOver, NVDA and JAWS, but also voice control and switch devices — never look at your pixels. They consume this tree through platform APIs (UIA on Windows, AX API on macOS, AT-SPI on Linux).",
        "Like the render tree, the accessibility tree is *derived and pruned*: `display: none` and `aria-hidden=\"true\"` subtrees are dropped entirely, and purely presentational wrappers (your styling `<div>`s) are flattened into `generic` nodes or removed. It is also *live* — DOM mutations update it incrementally, which is why this lesson pairs with the DOM Mutations exhibit.",
      ],
    },
    {
      kind: "text",
      heading: "How DOM becomes accessibility",
      body: [
        "The mapping runs on rules defined by the HTML-AAM and ARIA specifications. Native elements come with built-in mappings: `<button>` → role `button`, focusable, activatable with Enter/Space; `<input type=checkbox>` → role `checkbox` with a `checked` state the browser keeps in sync for free; `<h1>` → role `heading` with `level: 1`; `<nav>` → a `navigation` landmark.",
        "The **accessible name** is computed by a precedence algorithm (the *accessible name computation*): `aria-labelledby` wins over `aria-label`, which wins over a native association like `<label for>`, which wins over text content, which wins over `title`. When you hear that an icon-only button “has no name”, it means this algorithm came up empty — the screen reader can only announce “button”, which is useless.",
        "ARIA attributes patch the tree directly: `role=\"tab\"` overrides the element's implicit role, `aria-expanded=\"false\"` adds a state, `aria-label=\"Close\"` supplies a name. But ARIA **only changes the tree** — it adds zero behavior. A `<div role=\"button\">` announces as a button yet still isn't focusable and doesn't respond to Enter or Space until you write that code yourself. Hence the first rule of ARIA: *don't use ARIA* when a native element already does the whole job.",
      ],
    },
    {
      kind: "code",
      heading: "One form, mapped two ways",
      language: "html",
      code: `<!-- Semantic: the browser builds a rich a11y tree for free -->
<form>
  <label for="name">Your name</label>
  <input id="name" type="text">
  <label for="news">Subscribe</label>
  <input id="news" type="checkbox">
  <button>Sign up</button>
</form>

<!-- Div soup: identical pixels, empty a11y tree -->
<div class="form">
  <div class="lbl">Your name</div>
  <div class="input" contenteditable></div>
  <div class="lbl">Subscribe</div>
  <div class="check" onclick="toggle()"></div>
  <div class="btn" onclick="submit()">Sign up</div>
</div>`,
      caption:
        "The two snippets can be styled to look pixel-identical. Only one of them exists for assistive technology.",
    },
    {
      kind: "demo",
      heading: "Demo: watch the accessibility tree collapse",
      component: TreeCompareDemo,
      caption:
        "Toggle between semantic HTML and div-soup for the same small form. The DOM barely changes shape — the accessibility tree collapses into meaningless generics with no names, roles or focusability.",
    },
    {
      kind: "text",
      heading: "What a screen reader actually does with it",
      body: [
        "A screen reader is not a “page narrator” — it is a *browser for the accessibility tree*. Users navigate structurally: jump between headings (`H` in NVDA), list all landmarks or links, move form-field to form-field. That's why heading levels and landmarks matter mechanically, not aesthetically: they are the navigation index. A page whose visual hierarchy comes from font sizes on `<div>`s has an empty index.",
        "When focus moves or a state changes, the browser emits accessibility *events* (focus changed, checked changed, live-region updated) through the platform API, and the screen reader decides what to announce: role + name + state — “Subscribe, checkbox, not checked”. `aria-live` regions let you push announcements for things that change without focus, like “3 results found”.",
        "This also explains the cost model: every ARIA state you manage by hand (`aria-expanded`, `aria-selected`, `aria-checked`) is a contract to keep the tree in sync with your UI on every mutation. Native elements honor that contract automatically; custom widgets make *you* the maintainer.",
      ],
    },
    {
      kind: "text",
      heading: "Focus: the keyboard's cursor",
      body: [
        "Focus is to keyboard users what the pointer is to mouse users — there is exactly one focused element at a time (`document.activeElement`), and the **tab order** is the path through interactive elements, following DOM order by default. Interactive native elements (`a[href]`, `button`, `input`, `select`, `textarea`) are focusable out of the box; everything else is not.",
        "`tabindex` gives you three tools: `tabindex=\"0\"` adds an element to the natural tab order (for custom widgets), `tabindex=\"-1\"` makes it focusable *only programmatically* via `.focus()` (for moving focus to a dialog or an error summary), and positive values reorder the tab sequence — which is almost always a mistake, because the visual order and focus order drift apart.",
        "Focus **management** is the part apps get wrong: when a modal opens, move focus into it, keep Tab cycling inside it (a *deliberate* trap with an escape hatch — Esc closes, focus returns to the trigger). When you delete the item that had focus, move focus somewhere sensible instead of letting it fall back to `<body>`. For composite widgets like menus and grids, use a *roving tabindex*: one stop in the Tab order, arrow keys move the active item inside.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: the keyboard-only challenge",
      component: KeyboardChallengeDemo,
      caption:
        "Real focus events are tracked and scored: Tab presses, focus stops visited, and time to activate Save with Enter. Then switch to div-soup mode and try again — with zero focusable elements, the keyboard literally cannot reach the button. That is what an unlabeled onclick-div feels like every day for keyboard users.",
    },
    {
      kind: "text",
      heading: "The classic failures",
      body: [
        "**Icon buttons without names.** A `<button>` containing only an SVG has no accessible name — the name computation finds no text. Fix with `aria-label=\"Search\"` or visually-hidden text. This is the single most common issue in accessibility audits.",
        "**Keyboard traps.** A widget you can Tab *into* but not out of (custom date pickers and embedded canvases are notorious). The inverse failure — focus that escapes an open modal into the page behind it — is just as disorienting. Both are WCAG failures.",
        "**Contrast.** WCAG 2.x asks for a contrast ratio of at least **4.5:1** for normal text (3:1 for large text). Contrast is computed from the actual rendered colors — that trendy `#8b8ba3`-on-dark muted text can easily fail. Tooling (Lighthouse, axe, your browser's DevTools) computes the ratio for you.",
        "**Div-with-onclick.** As the challenge showed: no role, no name, no focus, no key handling, invisible to voice control (“click Sign up” can't match an unnamed generic). Recreating all of that on a `<div>` takes ~15 lines and is still worse than `<button>`.",
        "**Honesty note:** this lesson simplifies the platform layer — real browsers cache and shard the accessibility tree across processes, and each screen reader applies its own heuristics on top. The architecture shown (DOM → pruned tree of role/name/state → platform API → AT) is accurate.",
      ],
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt:
            "A screen reader announces a control as “button” with no label. What went wrong?",
          options: [
            "The button has no click handler attached",
            "The accessible name computation found nothing: no text content, no aria-label, no aria-labelledby",
            "The element is missing tabindex=\"0\"",
            "CSS has visibility: hidden on the button",
          ],
          answer: 1,
          explanation:
            "Role and name are separate. The element mapped to role `button` fine, but the name algorithm (aria-labelledby → aria-label → label association → content → title) came up empty — typical for icon-only buttons. visibility:hidden would remove it from the tree entirely.",
        },
        {
          prompt:
            "What does role=\"button\" on a <div> give you, by itself?",
          options: [
            "A fully working button: focus, Enter/Space activation, and the button role",
            "Only the announcement: the a11y tree says “button”, but no focusability or keyboard behavior",
            "Nothing until you also add aria-pressed",
            "Focusability, but no role announcement",
          ],
          answer: 1,
          explanation:
            "ARIA only edits the accessibility tree — it never adds behavior. You'd still need tabindex=\"0\", plus keydown handling for Enter and Space, to match what <button> does natively. That's why “use the native element” is the first rule of ARIA.",
        },
        {
          prompt: "When is tabindex=\"-1\" the right tool?",
          options: [
            "To remove a decorative image from the accessibility tree",
            "To put a custom widget into the natural Tab order",
            "To make an element focusable only via element.focus() — e.g. moving focus to a just-opened dialog",
            "To push an element to the end of the Tab order",
          ],
          answer: 2,
          explanation:
            "tabindex=\"-1\" means “programmatically focusable, not Tab-reachable” — exactly what you want for focus targets like dialogs, error summaries, or skip-link destinations. tabindex=\"0\" joins the Tab order; removing things from the a11y tree is aria-hidden's job.",
        },
        {
          prompt:
            "Which subtrees are pruned from the accessibility tree?",
          options: [
            "Only aria-hidden=\"true\" subtrees",
            "display:none and aria-hidden=\"true\" subtrees (and presentational wrappers get flattened)",
            "Any element without an ARIA role",
            "visibility:hidden elements only",
          ],
          answer: 1,
          explanation:
            "Both display:none and aria-hidden=\"true\" drop the subtree from the accessibility tree (visibility:hidden does too, though it keeps layout space in the render tree). Elements without explicit ARIA roles are absolutely still in the tree — they get implicit roles or become generics.",
        },
      ],
    },
    {
      kind: "text",
      heading: "Where to go from here",
      body: [
        "Accessibility work has a wonderfully mechanical core: *make the accessibility tree tell the truth*. Inspect it directly — Chrome and Firefox DevTools both have an Accessibility panel showing the computed role, name and states for any node, plus the full tree. Run your UI through the keyboard-only test you just practiced; it catches a remarkable share of real issues in thirty seconds.",
        "Automated tools (Lighthouse, axe-core) catch roughly a third of WCAG issues — the objectively computable ones like contrast, missing names and invalid ARIA. The rest — sensible focus order, honest announcements, whether the experience is *usable* — still needs a human with a keyboard and, ideally, a screen reader session. Try VoiceOver (Cmd+F5 on macOS) on your own app once; the empathy is permanent.",
        "Head to the *HTML Parsing* exhibit to see where the DOM tree comes from, and the *DOM Mutations* exhibit to see the machinery that keeps derived trees — render and accessibility alike — in sync as your app changes.",
      ],
    },
  ],
};
