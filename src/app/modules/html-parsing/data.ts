import type { SimStep } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export type TokenKind = "doctype" | "start" | "end" | "char" | "comment" | "eof";

export interface Token {
  kind: TokenKind;
  /** Tag name / character data / comment text. */
  text: string;
  attrs?: [string, string][];
}

export type NodeKind = "doc" | "doctype" | "el" | "text" | "comment";

export interface TreeNode {
  id: string;
  label: string;
  kind: NodeKind;
  children?: TreeNode[];
}

export interface Chunk {
  id: string;
  label: string;
  from: number;
  to: number;
}

export interface Note {
  kind: "fix" | "info" | "block";
  title: string;
  text: string;
}

export type NodeFlag = "implied" | "repaired" | "new";

/** One authored frame of the parser simulation (extends the shell's SimStep). */
export interface ParseFrame extends SimStep {
  /** [start, end) highlight range in the source string, or null. */
  cursor: [number, number] | null;
  /** WHATWG tokenizer state name(s) shown on the badge. */
  state: string;
  /** Tree-builder insertion mode. */
  mode: string;
  /** How many tokens (from the scenario's master list) have been emitted. */
  tokenCount: number;
  /** DOM node ids present in the tree at this moment. */
  present: string[];
  /** Per-node badges (implied / repaired / new). */
  flags: Record<string, NodeFlag>;
  /** Per-node label overrides (e.g. a text node growing across chunks). */
  labels?: Record<string, string>;
  /** Stack of open elements, bottom → top. */
  stack: string[];
  /** For streaming scenarios: arrival status per chunk. */
  chunkStatus?: ("pending" | "arrived")[];
  /** Parser-blocking script in progress. */
  blocked?: boolean;
  note?: Note;
}

export interface Scenario {
  id: string;
  label: string;
  source: string;
  tokens: Token[];
  tree: TreeNode;
  chunks?: Chunk[];
  frames: ParseFrame[];
}

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function find(src: string, sub: string, nth = 0): [number, number] {
  let idx = -1;
  for (let i = 0; i <= nth; i++) idx = src.indexOf(sub, idx + 1);
  if (idx < 0) throw new Error(`substring not found: ${sub}`);
  return [idx, idx + sub.length];
}

function tokenLabel(t: Token): string {
  switch (t.kind) {
    case "doctype":
      return `DOCTYPE(${t.text})`;
    case "start": {
      const attrs = t.attrs?.map(([k, v]) => ` ${k}="${v}"`).join("") ?? "";
      return `StartTag(${t.text}${attrs})`;
    }
    case "end":
      return `EndTag(${t.text})`;
    case "char":
      return `Characters("${t.text}")`;
    case "comment":
      return `Comment(${t.text})`;
    case "eof":
      return "EOF";
  }
}

function treeToInspect(
  node: TreeNode,
  present: Set<string>,
  labels?: Record<string, string>,
): unknown {
  const kids = (node.children ?? []).filter((c) => present.has(c.id));
  const label = labels?.[node.id] ?? node.label;
  if (kids.length === 0) return label;
  const obj: Record<string, unknown> = {};
  kids.forEach((c, i) => {
    const childLabel = labels?.[c.id] ?? c.label;
    obj[`${i}·${childLabel}`] = treeToInspect(c, present, labels);
  });
  return { [label]: obj };
}

interface FrameSpec {
  id: string;
  title: string;
  narration: string;
  cursor: [number, number] | null;
  state: string;
  mode: string;
  tokenCount: number;
  /** Node ids ADDED at this step (presence accumulates). */
  add?: string[];
  flags?: Record<string, NodeFlag>;
  labels?: Record<string, string>;
  stack: string[];
  chunkStatus?: ("pending" | "arrived")[];
  blocked?: boolean;
  note?: Note;
  highlight?: string[];
}

function buildFrames(specs: FrameSpec[], scenario: Omit<Scenario, "frames">): ParseFrame[] {
  const present: string[] = [];
  let lastChunkStatus: ("pending" | "arrived")[] | undefined;
  return specs.map((s) => {
    if (scenario.chunks) {
      // Carry chunk arrival state forward so pills never flicker off.
      lastChunkStatus = s.chunkStatus ?? lastChunkStatus;
      s = { ...s, chunkStatus: lastChunkStatus };
    }
    for (const id of s.add ?? []) if (!present.includes(id)) present.push(id);
    const snapshot = [...present];
    const inspect = {
      tokenizerState: s.state,
      insertionMode: s.mode,
      tokensEmitted: scenario.tokens.slice(0, s.tokenCount).map(tokenLabel),
      openElements: [...s.stack],
      domTree: treeToInspect(scenario.tree, new Set(snapshot), s.labels),
      ...(s.blocked !== undefined ? { parserBlocked: s.blocked } : {}),
    };
    return {
      id: s.id,
      title: s.title,
      narration: s.narration,
      cursor: s.cursor,
      state: s.state,
      mode: s.mode,
      tokenCount: s.tokenCount,
      present: snapshot,
      flags: s.flags ?? {},
      labels: s.labels,
      stack: s.stack,
      chunkStatus: s.chunkStatus,
      blocked: s.blocked,
      note: s.note,
      highlight: s.highlight,
      inspect,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Scenario 1 — Well-formed page                                      */
/* ------------------------------------------------------------------ */

const WELL_SRC = `<!DOCTYPE html>
<html>
<head><title>Demo</title></head>
<body>
<h1 class="hero">Hello</h1>
<!-- fin -->
</body>
</html>`;

const WELL_TOKENS: Token[] = [
  { kind: "doctype", text: "html" },
  { kind: "start", text: "html" },
  { kind: "start", text: "head" },
  { kind: "start", text: "title" },
  { kind: "char", text: "Demo" },
  { kind: "end", text: "title" },
  { kind: "end", text: "head" },
  { kind: "start", text: "body" },
  { kind: "start", text: "h1", attrs: [["class", "hero"]] },
  { kind: "char", text: "Hello" },
  { kind: "end", text: "h1" },
  { kind: "comment", text: " fin " },
  { kind: "end", text: "body" },
  { kind: "end", text: "html" },
  { kind: "eof", text: "" },
];

const WELL_TREE: TreeNode = {
  id: "doc",
  label: "#document",
  kind: "doc",
  children: [
    { id: "dt", label: "<!DOCTYPE html>", kind: "doctype" },
    {
      id: "html",
      label: "html",
      kind: "el",
      children: [
        {
          id: "head",
          label: "head",
          kind: "el",
          children: [
            {
              id: "title",
              label: "title",
              kind: "el",
              children: [{ id: "txt-demo", label: "“Demo”", kind: "text" }],
            },
          ],
        },
        {
          id: "body",
          label: "body",
          kind: "el",
          children: [
            {
              id: "h1",
              label: "h1 .hero",
              kind: "el",
              children: [{ id: "txt-hello", label: "“Hello”", kind: "text" }],
            },
            { id: "cm", label: "<!-- fin -->", kind: "comment" },
          ],
        },
      ],
    },
  ],
};

const wellBase = { id: "well", label: "Well-formed page", source: WELL_SRC, tokens: WELL_TOKENS, tree: WELL_TREE };

const WELL_FRAMES = buildFrames(
  [
    {
      id: "w1",
      title: "Bytes become characters",
      narration:
        "The network hands us raw bytes. First they're decoded — using the charset from the HTTP header or a <meta> tag — into a stream of characters. That stream feeds the tokenizer, which starts in the Data state, hunting for a '<'.",
      cursor: [0, 0],
      state: "Data",
      mode: "initial",
      tokenCount: 0,
      add: ["doc"],
      stack: [],
    },
    {
      id: "w2",
      title: "The DOCTYPE token",
      narration:
        "'<!' switches us through Markup declaration open into the DOCTYPE states. The tokenizer emits a DOCTYPE token, and the tree builder — still in its 'initial' insertion mode — uses it to pick standards mode. No doctype would mean quirks mode!",
      cursor: find(WELL_SRC, "<!DOCTYPE html>"),
      state: "DOCTYPE name",
      mode: "initial → before html",
      tokenCount: 1,
      add: ["dt"],
      flags: { dt: "new" },
      stack: [],
      highlight: ["dt"],
    },
    {
      id: "w3",
      title: "<html> start tag",
      narration:
        "A '<' flips the tokenizer to Tag open; a letter flips it to Tag name. At '>' it emits StartTag(html). The tree builder creates the html element, appends it to the document, and pushes it onto the stack of open elements.",
      cursor: find(WELL_SRC, "<html>"),
      state: "Tag open → Tag name",
      mode: "before html → before head",
      tokenCount: 2,
      add: ["html"],
      flags: { html: "new" },
      stack: ["html"],
      highlight: ["html"],
    },
    {
      id: "w4",
      title: "<head> start tag",
      narration:
        "Same dance for <head>: tokenize, emit, insert, push. The stack of open elements is the parser's memory of where it is in the tree — new nodes always attach under the element on top of the stack.",
      cursor: find(WELL_SRC, "<head>"),
      state: "Tag open → Tag name",
      mode: "before head → in head",
      tokenCount: 3,
      add: ["head"],
      flags: { head: "new" },
      stack: ["html", "head"],
      highlight: ["head"],
    },
    {
      id: "w5",
      title: "<title> switches to RCDATA",
      narration:
        "Here's a twist: after StartTag(title), the tree builder tells the tokenizer to switch into the RCDATA state. Inside a title, '<' mostly doesn't mean 'tag' — only the matching </title> can end it. The tokenizer and tree builder genuinely talk to each other.",
      cursor: find(WELL_SRC, "<title>"),
      state: "RCDATA",
      mode: "in head",
      tokenCount: 4,
      add: ["title"],
      flags: { title: "new" },
      stack: ["html", "head", "title"],
      highlight: ["title"],
    },
    {
      id: "w6",
      title: "Character tokens",
      narration:
        "'D', 'e', 'm', 'o' are each emitted as character tokens — I'm batching them into one for readability. The tree builder appends them to a Text node inside <title>. Consecutive characters always coalesce into a single Text node.",
      cursor: find(WELL_SRC, "Demo"),
      state: "RCDATA",
      mode: "in head",
      tokenCount: 5,
      add: ["txt-demo"],
      flags: { "txt-demo": "new" },
      stack: ["html", "head", "title"],
      highlight: ["txt-demo"],
    },
    {
      id: "w7",
      title: "Closing the head",
      narration:
        "EndTag(title) pops title off the stack and drops the tokenizer back to the Data state; EndTag(head) pops head and moves the insertion mode to 'after head'. Notice nothing is removed from the tree — popping just means 'done inserting here'.",
      cursor: find(WELL_SRC, "</title></head>"),
      state: "Tag open → End tag open",
      mode: "in head → after head",
      tokenCount: 7,
      stack: ["html"],
    },
    {
      id: "w8",
      title: "<body> start tag",
      narration:
        "StartTag(body) creates the body element and switches us to the 'in body' insertion mode — where a page spends nearly all of its parsing life. From here on, content becomes visible structure.",
      cursor: find(WELL_SRC, "<body>"),
      state: "Tag open → Tag name",
      mode: "after head → in body",
      tokenCount: 8,
      add: ["body"],
      flags: { body: "new" },
      stack: ["html", "body"],
      highlight: ["body"],
    },
    {
      id: "w9",
      title: "Attributes get tokenized too",
      narration:
        "Inside <h1 class=\"hero\">, the whitespace after the tag name sends the tokenizer through Before attribute name → Attribute name → Attribute value (double-quoted). The attribute rides along inside the StartTag token — it's not a separate token.",
      cursor: find(WELL_SRC, '<h1 class="hero">'),
      state: "Attribute name → Attribute value (double-quoted)",
      mode: "in body",
      tokenCount: 9,
      add: ["h1"],
      flags: { h1: "new" },
      stack: ["html", "body", "h1"],
      highlight: ["h1"],
    },
    {
      id: "w10",
      title: "Text in the body",
      narration:
        "The characters of 'Hello' are emitted one by one in the Data state and folded into a Text node under the h1 — the element on top of the stack. This is the text your users will actually see.",
      cursor: find(WELL_SRC, "Hello"),
      state: "Data",
      mode: "in body",
      tokenCount: 10,
      add: ["txt-hello"],
      flags: { "txt-hello": "new" },
      stack: ["html", "body", "h1"],
      highlight: ["txt-hello"],
    },
    {
      id: "w11",
      title: "</h1> pops the stack",
      narration:
        "EndTag(h1) pops h1 off the stack of open elements. The h1 subtree is complete; anything that comes next will attach under body again. Push on start tags, pop on end tags — that's the whole rhythm.",
      cursor: find(WELL_SRC, "</h1>"),
      state: "End tag open → Tag name",
      mode: "in body",
      tokenCount: 11,
      stack: ["html", "body"],
    },
    {
      id: "w12",
      title: "A comment token",
      narration:
        "'<!--' routes through Comment start into the Comment state until '-->'. The tree builder inserts a Comment node — yes, comments live in the DOM! You can find them with a TreeWalker, and some frameworks use them as markers.",
      cursor: find(WELL_SRC, "<!-- fin -->"),
      state: "Comment start → Comment",
      mode: "in body",
      tokenCount: 12,
      add: ["cm"],
      flags: { cm: "new" },
      stack: ["html", "body"],
      highlight: ["cm"],
    },
    {
      id: "w13",
      title: "Closing up",
      narration:
        "EndTag(body) switches the mode to 'after body', and EndTag(html) to 'after after body'. Fun spec detail: body and html technically stay on the stack until the very end — I'm showing them popped for clarity. Simplified, honestly.",
      cursor: find(WELL_SRC, "</body>\n</html>"),
      state: "End tag open → Tag name",
      mode: "after body → after after body",
      tokenCount: 14,
      stack: [],
    },
    {
      id: "w14",
      title: "EOF — the document is ready",
      narration:
        "The end-of-file token stops the parser. The document's readyState flips to 'interactive' and DOMContentLoaded fires. From one string of bytes we built a complete, spec-shaped tree — every browser on Earth builds exactly this one.",
      cursor: [WELL_SRC.length, WELL_SRC.length],
      state: "Data (EOF)",
      mode: "done",
      tokenCount: 15,
      stack: [],
      note: {
        kind: "info",
        title: "DOMContentLoaded",
        text: "Parsing finished → readyState 'interactive' → DOMContentLoaded fires on document.",
      },
    },
  ],
  wellBase,
);

/* ------------------------------------------------------------------ */
/* Scenario 2 — Broken markup                                         */
/* ------------------------------------------------------------------ */

const BROKEN_SRC = `<body>
<p>First
<div>Boxed</div>
<b>Bold, unclosed
</body>`;

const BROKEN_TOKENS: Token[] = [
  { kind: "start", text: "body" },
  { kind: "start", text: "p" },
  { kind: "char", text: "First" },
  { kind: "start", text: "div" },
  { kind: "char", text: "Boxed" },
  { kind: "end", text: "div" },
  { kind: "start", text: "b" },
  { kind: "char", text: "Bold, unclosed" },
  { kind: "end", text: "body" },
  { kind: "eof", text: "" },
];

const BROKEN_TREE: TreeNode = {
  id: "doc",
  label: "#document",
  kind: "doc",
  children: [
    {
      id: "html",
      label: "html",
      kind: "el",
      children: [
        { id: "head", label: "head", kind: "el" },
        {
          id: "body",
          label: "body",
          kind: "el",
          children: [
            {
              id: "p",
              label: "p",
              kind: "el",
              children: [{ id: "txt-first", label: "“First”", kind: "text" }],
            },
            {
              id: "div",
              label: "div",
              kind: "el",
              children: [{ id: "txt-boxed", label: "“Boxed”", kind: "text" }],
            },
            {
              id: "b",
              label: "b",
              kind: "el",
              children: [{ id: "txt-bold", label: "“Bold, unclosed”", kind: "text" }],
            },
          ],
        },
      ],
    },
  ],
};

const brokenBase = { id: "broken", label: "Broken markup", source: BROKEN_SRC, tokens: BROKEN_TOKENS, tree: BROKEN_TREE };

const BROKEN_FRAMES = buildFrames(
  [
    {
      id: "b1",
      title: "A rough fragment arrives",
      narration:
        "No doctype, no <html>, an unclosed <p>, an unclosed <b>. HTML parsers never throw — the spec defines an exact recovery for every error, so all browsers repair this identically. First consequence: no doctype means this document parses in quirks mode.",
      cursor: [0, 0],
      state: "Data",
      mode: "initial",
      tokenCount: 0,
      add: ["doc"],
      stack: [],
      note: {
        kind: "info",
        title: "Quirks mode",
        text: "Missing DOCTYPE → the document renders in quirks mode: old-IE box sizing, different line-height rules. Error #1 and we haven't parsed a tag yet.",
      },
    },
    {
      id: "b2",
      title: "<body> conjures <html> and <head>",
      narration:
        "The first token is StartTag(body), but the tree builder is in 'before html' — there's nowhere to put a body yet! So it synthesizes an html element, then an empty head, and only then inserts body. Three elements from one token.",
      cursor: find(BROKEN_SRC, "<body>"),
      state: "Tag open → Tag name",
      mode: "before html → … → in body",
      tokenCount: 1,
      add: ["html", "head", "body"],
      flags: { html: "implied", head: "implied", body: "new" },
      stack: ["html", "body"],
      highlight: ["html", "head"],
      note: {
        kind: "fix",
        title: "Fix-up: implied elements",
        text: "The parser inserted <html> and <head> that were never in the source. Every page you've ever inspected has a head — even ones that never wrote one.",
      },
    },
    {
      id: "b3",
      title: "<p> opens normally",
      narration:
        "StartTag(p) inserts a paragraph and pushes it. So far so good — the parser doesn't yet know this p will never be closed. It can't look ahead; it reacts token by token.",
      cursor: find(BROKEN_SRC, "<p>"),
      state: "Tag open → Tag name",
      mode: "in body",
      tokenCount: 2,
      add: ["p"],
      flags: { p: "new" },
      stack: ["html", "body", "p"],
      highlight: ["p"],
    },
    {
      id: "b4",
      title: "Text lands in the p",
      narration:
        "'First' becomes a Text node under the open p. The newline after it is also a character token — whitespace is real content to the tokenizer, though CSS will collapse it later.",
      cursor: find(BROKEN_SRC, "First"),
      state: "Data",
      mode: "in body",
      tokenCount: 3,
      add: ["txt-first"],
      flags: { "txt-first": "new" },
      stack: ["html", "body", "p"],
    },
    {
      id: "b5",
      title: "<div> arrives — conflict!",
      narration:
        "StartTag(div) shows up while a p is still open. HTML says a paragraph cannot contain a div. The 'in body' mode has a rule ready: before inserting a div, check whether a p element is 'in button scope' on the stack. It is. Trouble.",
      cursor: find(BROKEN_SRC, "<div>"),
      state: "Tag open → Tag name",
      mode: "in body",
      tokenCount: 4,
      stack: ["html", "body", "p"],
      highlight: ["p"],
      note: {
        kind: "info",
        title: "Parse error detected",
        text: "A <div> start tag with an open <p> on the stack. The spec's rule: act as if </p> had been seen, then continue.",
      },
    },
    {
      id: "b6",
      title: "Fix-up: implied </p>",
      narration:
        "The parser acts as if you had written </p>: it pops p off the stack, then inserts the div as a sibling — not a child — of the paragraph. This is why <p><div> never nests in the DOM, in any browser, ever.",
      cursor: find(BROKEN_SRC, "<div>"),
      state: "Tag open → Tag name",
      mode: "in body",
      tokenCount: 4,
      add: ["div"],
      flags: { p: "repaired", div: "new" },
      stack: ["html", "body", "div"],
      highlight: ["div"],
      note: {
        kind: "fix",
        title: "Fix-up: auto-closed <p>",
        text: "p was closed by an implied end tag. The div became body's child, not p's. Your CSS selector p > div will never match parsed HTML.",
      },
    },
    {
      id: "b7",
      title: "The div completes cleanly",
      narration:
        "'Boxed' fills a Text node, and EndTag(div) pops the div. Inside the repaired region, parsing is perfectly ordinary again — recovery is local, not contagious.",
      cursor: find(BROKEN_SRC, "<div>Boxed</div>"),
      state: "Data → End tag open",
      mode: "in body",
      tokenCount: 6,
      add: ["txt-boxed"],
      flags: { "txt-boxed": "new" },
      stack: ["html", "body"],
    },
    {
      id: "b8",
      title: "<b> — a formatting element",
      narration:
        "StartTag(b) pushes b onto the stack and also onto a second list: the 'list of active formatting elements'. That list is how the famous adoption-agency algorithm untangles things like <b><i>text</b>italic?</i> — a story for the Internals tab.",
      cursor: find(BROKEN_SRC, "<b>"),
      state: "Tag open → Tag name",
      mode: "in body",
      tokenCount: 7,
      add: ["b"],
      flags: { b: "new" },
      stack: ["html", "body", "b"],
      highlight: ["b"],
    },
    {
      id: "b9",
      title: "Text in the b",
      narration:
        "'Bold, unclosed' goes into a Text node under b. The author has already moved on — they'll never write </b>. The parser doesn't mind; it doesn't know yet.",
      cursor: find(BROKEN_SRC, "Bold, unclosed"),
      state: "Data",
      mode: "in body",
      tokenCount: 8,
      add: ["txt-bold"],
      flags: { "txt-bold": "new" },
      stack: ["html", "body", "b"],
    },
    {
      id: "b10",
      title: "</body> — but <b> is still open",
      narration:
        "EndTag(body) arrives while b sits on the stack. That's a parse error — the spec literally flags it — but the recovery is graceful: the parser checks the stack, notes the un-closed b, and proceeds to switch modes anyway.",
      cursor: find(BROKEN_SRC, "</body>"),
      state: "End tag open → Tag name",
      mode: "in body",
      tokenCount: 9,
      stack: ["html", "body", "b"],
      highlight: ["b"],
      note: {
        kind: "info",
        title: "Parse error detected",
        text: "</body> with an open <b> on the stack. Recovery: treat every still-open element below body as implicitly closed.",
      },
    },
    {
      id: "b11",
      title: "Fix-up: implicit close at </body>",
      narration:
        "The b is implicitly closed — its subtree is final — and the insertion mode moves to 'after body'. Had more text followed, the formatting-elements list would even re-open a new b for it, so the bold styling would 'leak' forward. Spec-defined magic.",
      cursor: find(BROKEN_SRC, "</body>"),
      state: "End tag open → Tag name",
      mode: "in body → after body",
      tokenCount: 9,
      flags: { b: "repaired" },
      stack: ["html", "body"],
      note: {
        kind: "fix",
        title: "Fix-up: auto-closed <b>",
        text: "The unclosed <b> was sealed when </body> arrived. Nothing was discarded — the tree keeps everything parsed so far.",
      },
    },
    {
      id: "b12",
      title: "EOF — a tidy tree anyway",
      narration:
        "At end-of-file the document closes with a complete, well-formed DOM: implied html and head, an auto-closed p, a rescued b. Four parse errors, zero exceptions, one deterministic tree. That resilience is why the web never white-screens on bad markup.",
      cursor: [BROKEN_SRC.length, BROKEN_SRC.length],
      state: "Data (EOF)",
      mode: "done",
      tokenCount: 10,
      stack: [],
      note: {
        kind: "info",
        title: "Deterministic recovery",
        text: "Since HTML5, error recovery is fully specified. Before that, every browser repaired tag soup differently — a compatibility nightmare.",
      },
    },
  ],
  brokenBase,
);

/* ------------------------------------------------------------------ */
/* Scenario 3 — Streaming + script                                    */
/* ------------------------------------------------------------------ */

const STREAM_SRC = `<html>
<body>
<h1>News</h1>
<script src="app.js"></script>
<p>Front-page story…</p>
</body>
</html>`;

const STREAM_TOKENS: Token[] = [
  { kind: "start", text: "html" },
  { kind: "start", text: "body" },
  { kind: "start", text: "h1" },
  { kind: "char", text: "New" },
  { kind: "char", text: "s" },
  { kind: "end", text: "h1" },
  { kind: "start", text: "script", attrs: [["src", "app.js"]] },
  { kind: "end", text: "script" },
  { kind: "start", text: "p" },
  { kind: "char", text: "Front-page story…" },
  { kind: "end", text: "p" },
  { kind: "end", text: "body" },
  { kind: "end", text: "html" },
  { kind: "eof", text: "" },
];

const STREAM_TREE: TreeNode = {
  id: "doc",
  label: "#document",
  kind: "doc",
  children: [
    {
      id: "html",
      label: "html",
      kind: "el",
      children: [
        { id: "head", label: "head", kind: "el" },
        {
          id: "body",
          label: "body",
          kind: "el",
          children: [
            {
              id: "h1",
              label: "h1",
              kind: "el",
              children: [{ id: "txt-news", label: "“News”", kind: "text" }],
            },
            { id: "script", label: "script [src=app.js]", kind: "el" },
            {
              id: "p",
              label: "p",
              kind: "el",
              children: [{ id: "txt-story", label: "“Front-page story…”", kind: "text" }],
            },
          ],
        },
      ],
    },
  ],
};

const c1End = STREAM_SRC.indexOf("s</h1>");
const c2End = STREAM_SRC.indexOf("</script>");

const STREAM_CHUNKS: Chunk[] = [
  { id: "c1", label: "chunk 1 · 1.2 KB", from: 0, to: c1End },
  { id: "c2", label: "chunk 2 · 0.9 KB", from: c1End, to: c2End },
  { id: "c3", label: "chunk 3 · 1.4 KB", from: c2End, to: STREAM_SRC.length },
];

const streamBase = {
  id: "stream",
  label: "Streaming + script",
  source: STREAM_SRC,
  tokens: STREAM_TOKENS,
  tree: STREAM_TREE,
  chunks: STREAM_CHUNKS,
};

const STREAM_FRAMES = buildFrames(
  [
    {
      id: "s1",
      title: "The request is in flight",
      narration:
        "We asked the server for a page. The response won't arrive as one blob — it streams in as TCP packets, surfaced to the parser as chunks. Browsers never wait for the whole document: parsing starts with the very first chunk.",
      cursor: null,
      state: "Data (waiting for bytes)",
      mode: "initial",
      tokenCount: 0,
      add: ["doc"],
      stack: [],
      chunkStatus: ["pending", "pending", "pending"],
    },
    {
      id: "s2",
      title: "Chunk 1 arrives",
      narration:
        "1.2 KB lands: '<html><body><h1>New' — and then it just… stops, mid-word. That's normal. The tokenizer will consume exactly what it has and hold its state at the boundary.",
      cursor: [0, c1End],
      state: "Data",
      mode: "initial",
      tokenCount: 0,
      stack: [],
      chunkStatus: ["arrived", "pending", "pending"],
    },
    {
      id: "s3",
      title: "Parsing starts immediately",
      narration:
        "html, body, h1 — tokenized, inserted, pushed. The page can already lay out and paint this partial tree. This is why you see content appear before the spinner stops: rendering doesn't wait for the parser to finish.",
      cursor: find(STREAM_SRC, "<html>\n<body>\n<h1>"),
      state: "Tag open → Tag name",
      mode: "before html → … → in body",
      tokenCount: 3,
      add: ["html", "head", "body", "h1"],
      flags: { h1: "new", head: "implied" },
      stack: ["html", "body", "h1"],
      highlight: ["h1"],
    },
    {
      id: "s4",
      title: "Paused mid-word at the chunk edge",
      narration:
        "The characters 'N', 'e', 'w' become a Text node — and then the input runs dry, mid-word. The tokenizer simply keeps its state (Data) and its half-built text and waits. Chunk boundaries can fall anywhere, even inside a tag name.",
      cursor: [STREAM_SRC.indexOf("New"), c1End],
      state: "Data (suspended at chunk boundary)",
      mode: "in body",
      tokenCount: 4,
      add: ["txt-news"],
      flags: { "txt-news": "new" },
      labels: { "txt-news": "“New”" },
      stack: ["html", "body", "h1"],
      chunkStatus: ["arrived", "pending", "pending"],
    },
    {
      id: "s5",
      title: "Chunk 2 completes the word",
      narration:
        "Chunk 2 arrives. The 's' joins the same Text node — 'News' — and </h1> pops the heading. Across a chunk boundary, the result is byte-for-byte identical to parsing the whole document at once.",
      cursor: [c1End, STREAM_SRC.indexOf("<script")],
      state: "Data → End tag open",
      mode: "in body",
      tokenCount: 6,
      labels: { "txt-news": "“News”" },
      stack: ["html", "body"],
      chunkStatus: ["arrived", "arrived", "pending"],
    },
    {
      id: "s6",
      title: "<script> — the parser must stop",
      narration:
        "StartTag(script) with a src and no async/defer: a classic, parser-blocking script. The parser cannot continue, because app.js might call document.write and inject markup right here. Everything halts until the script is fetched and executed.",
      cursor: find(STREAM_SRC, '<script src="app.js">'),
      state: "Script data",
      mode: "in body → text",
      tokenCount: 7,
      add: ["script"],
      flags: { script: "new" },
      stack: ["html", "body", "script"],
      blocked: true,
      chunkStatus: ["arrived", "arrived", "pending"],
      highlight: ["script"],
      note: {
        kind: "block",
        title: "Parser-blocking script",
        text: "Classic <script src> pauses parsing until download + execution complete. async and defer exist precisely to avoid this stall.",
      },
    },
    {
      id: "s7",
      title: "The preload scanner races ahead",
      narration:
        "While the main parser is parked, a second, lightweight tokenizer — the speculative preload scanner — sprints through the buffered bytes ahead. It builds no tree; it only spots src and href attributes and starts those downloads early, keeping the network busy.",
      cursor: [c2End, STREAM_SRC.length],
      state: "Script data (blocked) · preload scanner ahead",
      mode: "text",
      tokenCount: 7,
      stack: ["html", "body", "script"],
      blocked: true,
      chunkStatus: ["arrived", "arrived", "pending"],
      note: {
        kind: "info",
        title: "Speculative scanning",
        text: "Blink's HTMLPreloadScanner tokenizes ahead of the blocked parser to discover images, styles and scripts — often the biggest real-world loading win.",
      },
    },
    {
      id: "s8",
      title: "Chunk 3 arrives while blocked",
      narration:
        "The rest of the document lands, but the tree builder can't touch it yet — it's buffered. Note the asymmetry: the network kept streaming the whole time. Only DOM construction is paused.",
      cursor: [c2End, STREAM_SRC.length],
      state: "Script data (blocked)",
      mode: "text",
      tokenCount: 7,
      stack: ["html", "body", "script"],
      blocked: true,
      chunkStatus: ["arrived", "arrived", "arrived"],
    },
    {
      id: "s9",
      title: "app.js runs against a partial DOM",
      narration:
        "The script executes now, mid-parse. It can see the h1 — but document.querySelector('p') returns null, because the paragraph hasn't been parsed yet! This is exactly the bug that moves scripts to the bottom of the page, or onto defer.",
      cursor: find(STREAM_SRC, '<script src="app.js">'),
      state: "Script data (executing app.js)",
      mode: "text",
      tokenCount: 7,
      stack: ["html", "body", "script"],
      blocked: true,
      chunkStatus: ["arrived", "arrived", "arrived"],
      highlight: ["script"],
      note: {
        kind: "block",
        title: "Partial DOM visible to JS",
        text: "Inside app.js: document.querySelector('h1') → <h1>. document.querySelector('p') → null. The DOM below the script does not exist yet.",
      },
    },
    {
      id: "s10",
      title: "The parser resumes",
      narration:
        "Script done — no document.write surprises — so EndTag(script) pops it and the insertion mode returns to 'in body'. The parser picks up precisely where it left off, with chunk 3 already waiting in the buffer.",
      cursor: find(STREAM_SRC, "</script>"),
      state: "Data",
      mode: "text → in body",
      tokenCount: 8,
      stack: ["html", "body"],
      blocked: false,
      chunkStatus: ["arrived", "arrived", "arrived"],
    },
    {
      id: "s11",
      title: "Buffered markup flushes fast",
      narration:
        "With everything already in memory, the paragraph tokenizes in a burst: StartTag(p), seventeen character tokens, EndTag(p). Parsing buffered input is pure CPU work — it's the network and scripts that make loading slow, rarely the parser itself.",
      cursor: find(STREAM_SRC, "<p>Front-page story…</p>"),
      state: "Data",
      mode: "in body",
      tokenCount: 11,
      add: ["p", "txt-story"],
      flags: { p: "new", "txt-story": "new" },
      stack: ["html", "body"],
      highlight: ["p"],
    },
    {
      id: "s12",
      title: "EOF — interactive, then loaded",
      narration:
        "</body>, </html>, EOF. DOMContentLoaded fires now that the tree is complete; the load event will follow once images and subresources finish. Total story: the page appeared early, stalled once on a script, and finished from its buffer.",
      cursor: [STREAM_SRC.length, STREAM_SRC.length],
      state: "Data (EOF)",
      mode: "done",
      tokenCount: 14,
      stack: [],
      chunkStatus: ["arrived", "arrived", "arrived"],
      note: {
        kind: "info",
        title: "The moral",
        text: "Streaming parsing means first paint long before last byte — unless a parser-blocking script gets in the way. Use defer/async/type=module.",
      },
    },
  ],
  streamBase,
);

/* ------------------------------------------------------------------ */

export const SCENARIOS: Scenario[] = [
  { ...wellBase, frames: WELL_FRAMES },
  { ...brokenBase, frames: BROKEN_FRAMES },
  { ...streamBase, frames: STREAM_FRAMES },
];
