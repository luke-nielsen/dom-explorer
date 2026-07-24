import type { SimStep } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* The document and stylesheet under study                            */
/* ------------------------------------------------------------------ */

export interface DomEl {
  id: string;
  tag: string;
  idAttr?: string;
  classes: string[];
  parent: string | null;
  text?: string;
}

export const DOM: DomEl[] = [
  { id: "html", tag: "html", classes: [], parent: null },
  { id: "body", tag: "body", classes: [], parent: "html" },
  { id: "nav", tag: "nav", classes: ["top"], parent: "body" },
  { id: "a-home", tag: "a", idAttr: "home", classes: ["link"], parent: "nav", text: "Home" },
  { id: "main", tag: "main", classes: [], parent: "body" },
  { id: "p-intro", tag: "p", classes: ["intro"], parent: "main", text: "Welcome…" },
  { id: "a-read", tag: "a", classes: ["link"], parent: "main", text: "Read more" },
];

export function elLabel(el: DomEl): string {
  return `${el.tag}${el.idAttr ? `#${el.idAttr}` : ""}${el.classes.map((c) => `.${c}`).join("")}`;
}

export function childrenOf(id: string): DomEl[] {
  return DOM.filter((e) => e.parent === id);
}

export interface CssRule {
  id: string;
  selector: string;
  origin: "user agent" | "author";
  /** Specificity tuple (id, class, type). */
  spec: [number, number, number];
  decls: [string, string][];
}

export const RULES: CssRule[] = [
  {
    id: "ua-a",
    selector: "a:any-link",
    origin: "user agent",
    spec: [0, 1, 1],
    decls: [
      ["color", "-webkit-link (blue)"],
      ["text-decoration", "underline"],
    ],
  },
  {
    id: "r-body",
    selector: "body",
    origin: "author",
    spec: [0, 0, 1],
    decls: [
      ["color", "#475569"],
      ["font-size", "16px"],
      ["width", "600px"],
      ["margin", "0"],
    ],
  },
  {
    id: "r-p",
    selector: "p",
    origin: "author",
    spec: [0, 0, 1],
    decls: [
      ["color", "#64748b"],
      ["margin", "12px 0"],
    ],
  },
  {
    id: "r-intro",
    selector: ".intro",
    origin: "author",
    spec: [0, 1, 0],
    decls: [
      ["color", "#e2e8f0"],
      ["font-size", "18px"],
    ],
  },
  {
    id: "r-nava",
    selector: "nav a",
    origin: "author",
    spec: [0, 0, 2],
    decls: [["color", "#a78bfa"]],
  },
  {
    id: "r-alink",
    selector: "a.link",
    origin: "author",
    spec: [0, 1, 1],
    decls: [["text-decoration", "underline wavy"]],
  },
  {
    id: "r-home",
    selector: "#home",
    origin: "author",
    spec: [1, 0, 0],
    decls: [["color", "#f472b6"]],
  },
];

export const AUTHOR_CSS = `body    { color: #475569; font-size: 16px; width: 600px; margin: 0; }
p       { color: #64748b; margin: 12px 0; }
.intro  { color: #e2e8f0; font-size: 18px; }
nav a   { color: #a78bfa; }
a.link  { text-decoration: underline wavy; }
#home   { color: #f472b6; }`;

export const DOC_HTML = `<html>
  <body>
    <nav class="top">
      <a id="home" class="link">Home</a>
    </nav>
    <main>
      <p class="intro">Welcome…</p>
      <a class="link">Read more</a>
    </main>
  </body>
</html>`;

/** Which author+UA rules match each element (precomputed by hand). */
export const MATCHED: Record<string, string[]> = {
  html: [],
  body: ["r-body"],
  nav: [],
  "a-home": ["ua-a", "r-nava", "r-alink", "r-home"],
  main: [],
  "p-intro": ["r-p", "r-intro"],
  "a-read": ["ua-a", "r-alink"],
};

export interface ComputedEntry {
  value: string;
  from: string; // "rule <selector>" | "inherited from <el>" | "initial"
}

export const COMPUTED: Record<string, Record<string, ComputedEntry>> = {
  html: {
    color: { value: "canvastext", from: "initial (UA)" },
    "font-size": { value: "16px", from: "initial (UA)" },
  },
  body: {
    color: { value: "#475569", from: "body" },
    "font-size": { value: "16px", from: "body" },
    width: { value: "600px", from: "body" },
    margin: { value: "0", from: "body" },
  },
  nav: {
    color: { value: "#475569", from: "inherited ← body" },
    "font-size": { value: "16px", from: "inherited ← body" },
    width: { value: "auto", from: "initial (not inherited)" },
    margin: { value: "0px", from: "initial (not inherited)" },
  },
  "a-home": {
    color: { value: "#f472b6", from: "#home (cascade winner)" },
    "font-size": { value: "16px", from: "inherited ← body" },
    "text-decoration": { value: "underline wavy", from: "a.link" },
  },
  main: {
    color: { value: "#475569", from: "inherited ← body" },
    "font-size": { value: "16px", from: "inherited ← body" },
  },
  "p-intro": {
    color: { value: "#e2e8f0", from: ".intro (beats p on specificity)" },
    "font-size": { value: "18px", from: ".intro" },
    margin: { value: "12px 0", from: "p" },
  },
  "a-read": {
    color: { value: "-webkit-link (blue)", from: "UA a:any-link — no author rule sets it" },
    "font-size": { value: "16px", from: "inherited ← body" },
    "text-decoration": { value: "underline wavy", from: "a.link" },
  },
};

/* ------------------------------------------------------------------ */
/* Frames                                                             */
/* ------------------------------------------------------------------ */

export type Phase = "parse" | "match" | "spec" | "inherit" | "cascade";

export interface Walk {
  ruleId: string;
  candidateId: string;
  /** Nodes checked while walking up, in order, with pass/fail. */
  hops: { el: string; label: string; ok: boolean }[];
  result: "match" | "fail";
}

export interface ScoreRow {
  ruleId: string;
  value: string;
  /** false once eliminated at this step. */
  alive: boolean;
  winner?: boolean;
  reason?: string;
}

export interface CssFrame extends SimStep {
  phase: Phase;
  /** parse phase: rules present in the CSSOM tree so far. */
  cssomCount?: number;
  cssomExpand?: boolean;
  showTokens?: boolean;
  /** match phase */
  walk?: Walk;
  candidates?: string[];
  matchedVisible?: string[]; // rule ids confirmed matched so far, per featured el
  /** spec phase */
  scoreboard?: { prop: string; el: string; rows: ScoreRow[]; stage: string };
  /** inherit phase */
  flow?: { props: string[]; depth: number; blocked?: string[] };
  /** cascade phase: 0=all candidates, 1=origin filtered, 2=specificity filtered, 3=winner */
  funnel?: 0 | 1 | 2 | 3;
  focusEl?: string;
}

const specTable = Object.fromEntries(
  RULES.filter((r) => r.origin === "author").map((r) => [
    r.selector,
    `(${r.spec.join(",")})`,
  ]),
);

const cssomInspect = (count: number) => ({
  CSSStyleSheet: {
    href: "styles.css",
    cssRules: RULES.filter((r) => r.origin === "author")
      .slice(0, count)
      .map((r) => ({
        selectorText: r.selector,
        style: Object.fromEntries(r.decls),
      })),
  },
});

export const CSS_FRAMES: CssFrame[] = [
  /* ---------------- parse phase ---------------- */
  {
    id: "p1",
    title: "A stylesheet arrives",
    narration:
      "The HTML parser met a <link rel=\"stylesheet\"> and fetched styles.css. Like HTML, it lands as bytes, becomes characters, and now needs parsing — but CSS has its own, much simpler grammar: rules, selectors, declarations.",
    phase: "parse",
    cssomCount: 0,
    inspect: { CSSStyleSheet: { href: "styles.css", cssRules: "parsing…" } },
  },
  {
    id: "p2",
    title: "Tokenizing CSS",
    narration:
      "The CSS tokenizer chops the text into idents, delimiters, braces, colons and dimension tokens. 'body', '{', 'color', ':', '#475569', ';', '}' — then the parser groups tokens into a prelude (the selector) and a declaration block.",
    phase: "parse",
    cssomCount: 0,
    showTokens: true,
    inspect: {
      tokens: ["ident(body)", "{", "ident(color)", ":", "hash(475569)", ";", "ident(font-size)", ":", "dimension(16px)", ";", "…", "}"],
    },
  },
  {
    id: "p3",
    title: "Rules become objects",
    narration:
      "Each rule becomes a CSSStyleRule object: a parsed selector plus a declaration map. They hang off a CSSStyleSheet — this object tree is the CSSOM, the CSS Object Model. It's live: scripts can read and edit it via document.styleSheets.",
    phase: "parse",
    cssomCount: 3,
    inspect: cssomInspect(3),
  },
  {
    id: "p4",
    title: "The CSSOM is complete",
    narration:
      "All six author rules parsed. Note what the CSSOM is not: it knows nothing about your DOM yet. It's a pure database of 'if an element ever looks like X, apply Y'. Connecting it to actual elements is the next act.",
    phase: "parse",
    cssomCount: 6,
    cssomExpand: true,
    inspect: cssomInspect(6),
  },

  /* ---------------- match phase ---------------- */
  {
    id: "m1",
    title: "Enter the DOM",
    narration:
      "Here's the document these styles will dress. For every element, the style engine must answer: which rules match me? Done naively that's every rule × every element — real pages have thousands of both, so the algorithm matters.",
    phase: "match",
    inspect: { question: "for each element: which of the 7 rules (6 author + UA) match?" },
  },
  {
    id: "m2",
    title: "Selectors match right-to-left",
    narration:
      "Take 'nav a'. Surprise: engines read it backwards. The rightmost compound — 'a' — is the key. Instead of finding every nav and searching inside, the engine starts from each a element and walks up checking ancestors. Both anchors are candidates.",
    phase: "match",
    candidates: ["a-home", "a-read"],
    highlight: ["a-home", "a-read"],
    inspect: {
      rule: "nav a",
      keySelector: "a (rightmost compound)",
      candidates: ["a#home.link", "a.link"],
    },
  },
  {
    id: "m3",
    title: "Candidate 1: a.link — walk up… fail",
    narration:
      "Start at the 'Read more' anchor. The descendant combinator says: some ancestor must be a nav. Parent is main — not a nav. Grandparent body — no. html — no. Out of ancestors: the rule does not match this element. That walk is the cost of descendant selectors.",
    phase: "match",
    walk: {
      ruleId: "r-nava",
      candidateId: "a-read",
      hops: [
        { el: "main", label: "main — is it <nav>? ✗", ok: false },
        { el: "body", label: "body — is it <nav>? ✗", ok: false },
        { el: "html", label: "html — is it <nav>? ✗", ok: false },
      ],
      result: "fail",
    },
    highlight: ["a-read"],
    inspect: {
      rule: "nav a",
      candidate: "a.link (in main)",
      walk: ["main ✗", "body ✗", "html ✗"],
      result: "NO MATCH",
    },
  },
  {
    id: "m4",
    title: "Candidate 2: a#home — match!",
    narration:
      "Now the 'Home' anchor. First hop up: nav.top — that is a nav! The walk stops at the first success, the rule matches, and 'nav a { color: #a78bfa }' joins this element's match list. One hop versus three: tree shape changes matching cost.",
    phase: "match",
    walk: {
      ruleId: "r-nava",
      candidateId: "a-home",
      hops: [{ el: "nav", label: "nav.top — is it <nav>? ✓", ok: true }],
      result: "match",
    },
    highlight: ["a-home"],
    matchedVisible: ["r-nava"],
    inspect: {
      rule: "nav a",
      candidate: "a#home.link",
      walk: ["nav.top ✓"],
      result: "MATCH",
      matchedRulesForHome: ["nav a"],
    },
  },
  {
    id: "m5",
    title: "Simple selectors are cheap",
    narration:
      "'.intro' has no combinators — the engine just checks the element's own class list. p.intro: yes. Everything else: no. '#home' is even cheaper. This is why class- and id-keyed selectors are the workhorses of fast CSS.",
    phase: "match",
    walk: {
      ruleId: "r-intro",
      candidateId: "p-intro",
      hops: [],
      result: "match",
    },
    highlight: ["p-intro"],
    matchedVisible: ["r-nava", "r-intro"],
    inspect: {
      rule: ".intro",
      candidate: "p.intro",
      check: "own class list contains 'intro' → MATCH, no tree walk needed",
    },
  },
  {
    id: "m6",
    title: "Rule buckets make it scale",
    narration:
      "Blink never tests all rules against all elements. At CSSOM build time it indexes rules into hash maps by their key selector — by id, class, and tag name. Styling an element then only tests the few rules from its own buckets. Here are the final match lists.",
    phase: "match",
    matchedVisible: ["r-nava", "r-intro", "r-alink", "r-home", "r-p", "r-body", "ua-a"],
    inspect: {
      ruleBuckets: {
        byId: { home: ["#home"] },
        byClass: { intro: [".intro"], link: ["a.link"] },
        byTag: { body: ["body"], p: ["p"], a: ["nav a", "a:any-link (UA)"] },
      },
      matchLists: Object.fromEntries(
        DOM.map((e) => [
          elLabel(e),
          (MATCHED[e.id] ?? []).map(
            (rid) => RULES.find((r) => r.id === rid)?.selector ?? rid,
          ),
        ]),
      ),
    },
  },

  /* ---------------- specificity phase ---------------- */
  {
    id: "sp1",
    title: "Scoring selectors: (id, class, type)",
    narration:
      "Multiple rules matched a#home and they disagree about color. Enter specificity: each selector gets a three-part score — count of id selectors, then classes/attributes/pseudo-classes, then type names and pseudo-elements. Compared left to right, no carrying: (1,0,0) beats (0,99,99).",
    phase: "spec",
    focusEl: "a-home",
    inspect: { specificity: specTable },
  },
  {
    id: "sp2",
    title: "The battle for color on a#home",
    narration:
      "Three matched rules declare color: the UA default, 'nav a' at (0,0,2), and '#home' at (1,0,0). All matched — but only one value can win per property. Let's fight it out on the scoreboard.",
    phase: "spec",
    focusEl: "a-home",
    highlight: ["a-home"],
    scoreboard: {
      prop: "color",
      el: "a-home",
      stage: "contenders",
      rows: [
        { ruleId: "ua-a", value: "-webkit-link (blue)", alive: true },
        { ruleId: "r-nava", value: "#a78bfa", alive: true },
        { ruleId: "r-home", value: "#f472b6", alive: true },
      ],
    },
    inspect: {
      element: "a#home.link",
      property: "color",
      contenders: ["a:any-link (UA) → blue", "nav a → #a78bfa", "#home → #f472b6"],
    },
  },
  {
    id: "sp3",
    title: "The id wins",
    narration:
      "Among author rules, #home's (1,0,0) trumps nav a's (0,0,2) — one id outweighs any number of type selectors. The a#home link will be pink. If two selectors ever tie exactly, the one later in source order wins; that's the final tie-breaker.",
    phase: "spec",
    focusEl: "a-home",
    highlight: ["a-home"],
    scoreboard: {
      prop: "color",
      el: "a-home",
      stage: "specificity",
      rows: [
        { ruleId: "ua-a", value: "-webkit-link (blue)", alive: false, reason: "lower origin (UA)" },
        { ruleId: "r-nava", value: "#a78bfa", alive: false, reason: "(0,0,2) < (1,0,0)" },
        { ruleId: "r-home", value: "#f472b6", alive: true, winner: true },
      ],
    },
    inspect: {
      winner: "#home → color: #f472b6",
      because: ["author beats user-agent origin", "(1,0,0) beats (0,0,2)"],
      tieBreaker: "equal specificity → later in source order wins",
    },
  },
  {
    id: "sp4",
    title: "!important flips the order",
    narration:
      "One escape hatch: !important. Important author declarations beat normal ones — but important UA declarations beat even those, the priority order literally reverses. It's a blunt instrument; modern CSS prefers @layer, or :where() which zeroes out specificity entirely.",
    phase: "spec",
    focusEl: "a-home",
    scoreboard: {
      prop: "color",
      el: "a-home",
      stage: "what-if: nav a { color: #a78bfa !important }",
      rows: [
        { ruleId: "r-home", value: "#f472b6", alive: false, reason: "normal loses to !important" },
        { ruleId: "r-nava", value: "#a78bfa !important", alive: true, winner: true },
      ],
    },
    inspect: {
      priority: [
        "transitions",
        "UA !important",
        "user !important",
        "author !important",
        "animations",
        "author normal",
        "user normal",
        "UA normal",
      ],
      note: "simplified — @layer adds sub-steps within the author origin",
    },
  },

  /* ---------------- inheritance phase ---------------- */
  {
    id: "in1",
    title: "Inheritance: values flow downhill",
    narration:
      "body sets color and font-size, yet nav, main and both anchors never mention them. For inherited properties — mostly text things — an element with no declared value takes its parent's computed value. Watch them cascade down the tree, generation by generation.",
    phase: "inherit",
    flow: { props: ["color: #475569", "font-size: 16px"], depth: 3 },
    inspect: {
      inheritedProperties: ["color", "font-*", "line-height", "letter-spacing", "visibility", "cursor", "text-align"],
      flow: "body → nav → a#home, body → main → p.intro / a.link",
    },
  },
  {
    id: "in2",
    title: "Box properties stay put",
    narration:
      "body also sets width: 600px and margin: 0 — and those go nowhere. Imagine if width inherited: every child would be 600px wide! Layout-affecting properties default to their initial value instead. Only the text-ish properties travel.",
    phase: "inherit",
    flow: { props: ["color: #475569", "font-size: 16px"], depth: 3, blocked: ["width: 600px", "margin: 0"] },
    inspect: {
      notInherited: { width: "→ auto (initial)", margin: "→ 0 (initial)", border: "→ none", padding: "→ 0" },
      whyNot: "box geometry inheriting would make layout unusable",
    },
  },
  {
    id: "in3",
    title: "Declared beats inherited, always",
    narration:
      "p.intro inherits color #475569 from body — but .intro declares color #e2e8f0, and any declared value, however weak its specificity, beats inheritance. You can also opt in explicitly: 'color: inherit' turns inheritance into a declared value. Simplified here: the full defaulting chain is declared → inherited → initial.",
    phase: "inherit",
    focusEl: "p-intro",
    highlight: ["p-intro"],
    flow: { props: ["color: #475569", "font-size: 16px"], depth: 3 },
    inspect: {
      element: "p.intro",
      color: { inherited: "#475569 (from body)", declared: "#e2e8f0 (.intro)", winner: "#e2e8f0 — declared beats inherited" },
      computedStyle: COMPUTED["p-intro"],
    },
  },

  /* ---------------- cascade phase ---------------- */
  {
    id: "c1",
    title: "The cascade: one funnel per property",
    narration:
      "Time to assemble everything. For each element and each property, every matching declaration is poured into a funnel. Three sieves — origin & importance, specificity, source order — let exactly one value through. Let's run color on a#home end to end.",
    phase: "cascade",
    focusEl: "a-home",
    highlight: ["a-home"],
    funnel: 0,
    inspect: {
      element: "a#home.link",
      property: "color",
      declarations: [
        { from: "a:any-link", origin: "user agent", value: "-webkit-link" },
        { from: "nav a", origin: "author", spec: "(0,0,2)", value: "#a78bfa" },
        { from: "#home", origin: "author", spec: "(1,0,0)", value: "#f472b6" },
      ],
    },
  },
  {
    id: "c2",
    title: "Sieve 1: origin & importance",
    narration:
      "For normal declarations the origin order is user-agent < user < author — the page author has the last word over browser defaults. The UA's blue link color is eliminated first. (With !important the same list reverses — that's the flip we saw earlier.)",
    phase: "cascade",
    focusEl: "a-home",
    funnel: 1,
    inspect: {
      originOrder: "UA < user < author (for normal declarations)",
      eliminated: ["a:any-link (UA) → -webkit-link"],
      surviving: ["nav a → #a78bfa", "#home → #f472b6"],
    },
  },
  {
    id: "c3",
    title: "Sieve 2: specificity",
    narration:
      "Two author declarations survive, so specificity decides: (1,0,0) versus (0,0,2). The id selector wins and #a78bfa is filtered out. Sieve 3 — source order — never even runs here; it only breaks exact ties.",
    phase: "cascade",
    focusEl: "a-home",
    funnel: 2,
    inspect: {
      comparing: { "#home": "(1,0,0)", "nav a": "(0,0,2)" },
      eliminated: ["nav a → #a78bfa"],
      surviving: ["#home → #f472b6"],
    },
  },
  {
    id: "c4",
    title: "A computed style is born",
    narration:
      "color: #f472b6 exits the funnel and joins a#home's computed style, alongside the inherited font-size and a.link's text-decoration. Repeat for every property of every element and you have the style pass's full output — the input the render tree is built from.",
    phase: "cascade",
    focusEl: "a-home",
    highlight: ["a-home"],
    funnel: 3,
    inspect: { element: "a#home.link", computedStyle: COMPUTED["a-home"] },
  },
  {
    id: "c5",
    title: "Explore the finished styles",
    narration:
      "That's the whole machine: parse to CSSOM, match right-to-left, score with specificity, inherit the text properties, cascade to a single winner per property. Click any element in the tree to inspect its matched rules and computed style — then take the pipeline exhibit to see where these values go next.",
    phase: "cascade",
    funnel: 3,
    inspect: {
      tip: "click a DOM node on the stage",
      computedStyles: Object.fromEntries(
        DOM.map((e) => [elLabel(e), COMPUTED[e.id] ?? {}]),
      ),
    },
  },
];
