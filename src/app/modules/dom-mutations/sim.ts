import type { SimStep, SourceSample } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type NodeState = "normal" | "new" | "dying" | "updated";

export interface MNode {
  id: string;
  label: string;
  text?: string;
  state?: NodeState;
  listener?: string;
  /** flash the listener badge red — it is about to be lost */
  listenerDoomed?: boolean;
  observed?: boolean;
  attr?: string;
  children?: MNode[];
}

export interface HeapItem {
  id: string;
  label: string;
  state: "alive" | "leak" | "collected";
  note?: string;
}

export type PipeState = "idle" | "run" | "skip";
export interface Pipeline {
  style: PipeState;
  layout: PipeState;
  paint: PipeState;
  composite: PipeState;
  note?: string;
}

export interface PageItem {
  id: string;
  kind: "title" | "row" | "button";
  label: string;
  state?: "normal" | "new" | "gone" | "flash" | "broken" | "disabled";
}

export interface VRow {
  id: string;
  label: string;
  vkey?: string;
  state?: "normal" | "new" | "moved" | "updated" | "cursor";
}

export interface DiffOp {
  op: string;
  kind: "move" | "update" | "insert" | "remove" | "keep";
}

export interface MutRecord {
  type: "childList" | "attributes" | "characterData";
  target: string;
  detail: string;
}

export interface CostPanel {
  title: string;
  rows: Array<{ label: string; value: string; bad?: boolean }>;
}

export interface MFrame {
  tree: MNode;
  heap: HeapItem[];
  page: PageItem[];
  pipeline: Pipeline;
  callout?: string;
  cost?: CostPanel;
  /** React scenario */
  vdomOld?: VRow[];
  vdomNew?: VRow[];
  diffOps?: DiffOp[];
  /** MutationObserver scenario */
  records?: MutRecord[];
  recordsDelivered?: boolean;
  loop?: { task: "idle" | "running" | "done"; microtask: "idle" | "running" | "done" };
}

export interface MScenario {
  id: string;
  label: string;
  steps: SimStep[];
  frames: MFrame[];
  source: SourceSample[];
  /** which middle panel the stage shows */
  panel: "page" | "vdom" | "observer";
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const n = (
  id: string,
  label: string,
  opts: Omit<Partial<MNode>, "id" | "label"> = {},
  children?: MNode[],
): MNode => ({ id, label, children, ...opts });

const pipe = (
  style: PipeState = "idle",
  layout: PipeState = "idle",
  paint: PipeState = "idle",
  composite: PipeState = "idle",
  note?: string,
): Pipeline => ({ style, layout, paint, composite, note });

const IDLE = pipe();

/** Serialize a tree for the Inspect tab. */
function snap(node: MNode): unknown {
  const o: Record<string, unknown> = { tag: node.label };
  if (node.text) o.text = node.text;
  if (node.listener) o.listener = node.listener;
  if (node.attr) o.attr = node.attr;
  if (node.observed) o.observed = true;
  if (node.state && node.state !== "normal") o.state = node.state;
  if (node.children?.length) o.children = node.children.map(snap);
  return o;
}

interface StepIn {
  id: string;
  title: string;
  narration: string;
  frame: MFrame;
  inspectExtra?: Record<string, unknown>;
  highlight?: string[];
}

function build(items: StepIn[]): { steps: SimStep[]; frames: MFrame[] } {
  return {
    steps: items.map((s) => ({
      id: s.id,
      title: s.title,
      narration: s.narration,
      highlight: s.highlight,
      inspect: {
        domTree: snap(s.frame.tree),
        pipelineWork: {
          style: s.frame.pipeline.style,
          layout: s.frame.pipeline.layout,
          paint: s.frame.pipeline.paint,
          composite: s.frame.pipeline.composite,
          ...(s.frame.pipeline.note ? { note: s.frame.pipeline.note } : {}),
        },
        ...(s.frame.heap.length
          ? {
              heap: s.frame.heap.map((h) => `${h.label} [${h.state}]${h.note ? " — " + h.note : ""}`),
            }
          : {}),
        ...(s.frame.diffOps?.length
          ? { vdomDiffOps: s.frame.diffOps.map((o) => o.op) }
          : {}),
        ...(s.frame.records?.length
          ? {
              mutationRecords: s.frame.records.map((r) => ({
                type: r.type,
                target: r.target,
                detail: r.detail,
              })),
              delivered: s.frame.recordsDelivered ?? false,
            }
          : {}),
        ...(s.inspectExtra ?? {}),
      },
    })),
    frames: items.map((s) => s.frame),
  };
}

/* ------------------------------------------------------------------ */
/* Base tree for scenarios a–c                                         */
/* ------------------------------------------------------------------ */

interface BaseOpts {
  li1?: Partial<MNode> | null;
  li2?: Partial<MNode> | null;
  li3?: Partial<MNode> | null;
  extra?: MNode[];
  li1Listener?: boolean;
  observed?: boolean;
  buttonAttr?: string;
}

function baseTree(o: BaseOpts = {}): MNode {
  const lis: MNode[] = [];
  if (o.li1 !== null)
    lis.push(
      n("li1", "<li>", {
        text: "Pay invoices",
        ...(o.li1Listener ? { listener: "onItemClick" } : {}),
        ...(o.li1 ?? {}),
      }),
    );
  if (o.li2 !== null) lis.push(n("li2", "<li>", { text: "Book flights", ...(o.li2 ?? {}) }));
  if (o.li3 !== null) lis.push(n("li3", "<li>", { text: "Reply to Ana", ...(o.li3 ?? {}) }));
  if (o.extra) lis.push(...o.extra);
  return n("app", "<div id=app>", { observed: o.observed }, [
    n("h1", "<h1>", { text: "Inbox" }),
    n("list", "<ul id=list>", {}, lis),
    n("btn", "<button>", { text: "Refresh", listener: "onRefresh", attr: o.buttonAttr }),
  ]);
}

interface PageOpts {
  rows?: Array<{ id: string; label: string; state?: PageItem["state"] }>;
  buttonState?: PageItem["state"];
}

function basePage(o: PageOpts = {}): PageItem[] {
  const rows = o.rows ?? [
    { id: "p1", label: "Pay invoices" },
    { id: "p2", label: "Book flights" },
    { id: "p3", label: "Reply to Ana" },
  ];
  return [
    { id: "pt", kind: "title", label: "Inbox" },
    ...rows.map((r): PageItem => ({ id: r.id, kind: "row", label: r.label, state: r.state })),
    { id: "pb", kind: "button", label: "Refresh", state: o.buttonState },
  ];
}

/* ------------------------------------------------------------------ */
/* Scenario A — appendChild                                            */
/* ------------------------------------------------------------------ */

function scenarioAppend(): MScenario {
  const { steps, frames } = build([
    {
      id: "intro",
      title: "The starting state",
      narration:
        "A small inbox app: a heading, a list of three todos, a button. On the right is the rendered page; below, the rendering pipeline — style, layout, paint, composite. Every DOM mutation lights up some subset of those stages. Let's add a fourth todo the polite way: appendChild.",
      frame: { tree: baseTree(), heap: [], page: basePage(), pipeline: IDLE },
    },
    {
      id: "create",
      title: "document.createElement",
      narration:
        "document.createElement(“li”) allocates a brand-new element object — but look: the tree and the page are untouched, and every pipeline light stays dark. The node exists only on the JS heap. Detached nodes are invisible to rendering.",
      frame: {
        tree: baseTree(),
        heap: [{ id: "h1", label: "<li> (detached)", state: "alive", note: "not in the document" }],
        page: basePage(),
        pipeline: IDLE,
        callout: "const li = document.createElement(\"li\")",
      },
    },
    {
      id: "set-text",
      title: "Mutating a detached node is free",
      narration:
        "We set li.textContent = “Draft OKRs”. Still nothing on the pipeline — you can build an arbitrarily complex subtree off-screen at zero rendering cost. This is why batching work into a detached node or a DocumentFragment is such an effective pattern.",
      frame: {
        tree: baseTree(),
        heap: [{ id: "h1", label: "<li> “Draft OKRs”", state: "alive", note: "still detached — rendering cost: 0" }],
        page: basePage(),
        pipeline: IDLE,
        callout: "li.textContent = \"Draft OKRs\"  // no pipeline work",
      },
    },
    {
      id: "append-call",
      title: "list.appendChild(li)",
      narration:
        "Now the mutation: list.appendChild(li). The engine splices the node into the ul's child list, sets its parentNode, and — crucially — marks ancestors dirty for style and layout. This call itself is cheap; it mostly sets flags.",
      frame: {
        tree: baseTree(),
        heap: [{ id: "h1", label: "<li> “Draft OKRs”", state: "alive", note: "being inserted…" }],
        page: basePage(),
        pipeline: IDLE,
        callout: "list.appendChild(li)",
      },
      highlight: ["list"],
    },
    {
      id: "inserted",
      title: "In the tree — but not on screen",
      narration:
        "The node is now in the DOM tree — but the page on the right hasn't changed! DOM mutation and pixel updates are decoupled: the browser waits for the next rendering opportunity (the next frame) before doing any visual work. Your script keeps running meanwhile.",
      frame: {
        tree: baseTree({ extra: [n("li4", "<li>", { text: "Draft OKRs", state: "new" })] }),
        heap: [],
        page: basePage(),
        pipeline: pipe("idle", "idle", "idle", "idle", "waiting for next frame"),
        callout: "DOM updated ✓ — pixels not yet",
      },
      highlight: ["li4"],
    },
    {
      id: "style",
      title: "Frame begins: style recalc",
      narration:
        "The frame arrives. First, style: the engine resolves computed style for the new li — and only for the dirty subtree, not the whole document. Selector matching runs against the new element; its siblings may also recompute if structural pseudo-classes like :last-child are in play.",
      frame: {
        tree: baseTree({ extra: [n("li4", "<li>", { text: "Draft OKRs", state: "new" })] }),
        heap: [],
        page: basePage(),
        pipeline: pipe("run", "idle", "idle", "idle", "1 new element (+ affected siblings)"),
      },
    },
    {
      id: "layout",
      title: "Layout",
      narration:
        "Layout next: the new li needs geometry, the ul grows taller, and everything below the list shifts down. Layout dirtiness propagates up the containing-block chain — the button's position changes even though the button itself wasn't touched.",
      frame: {
        tree: baseTree({ extra: [n("li4", "<li>", { text: "Draft OKRs", state: "new" })] }),
        heap: [],
        page: basePage(),
        pipeline: pipe("run", "run", "idle", "idle", "list + shifted siblings"),
      },
    },
    {
      id: "paint",
      title: "Paint & composite",
      narration:
        "Paint records new drawing commands for the changed region, raster produces pixels, and the compositor assembles the frame. Now — and only now — the new row appears on screen. One appendChild, one trip through the pipeline.",
      frame: {
        tree: baseTree({ extra: [n("li4", "<li>", { text: "Draft OKRs", state: "new" })] }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p1", label: "Pay invoices" },
            { id: "p2", label: "Book flights" },
            { id: "p3", label: "Reply to Ana" },
            { id: "p4", label: "Draft OKRs", state: "new" },
          ],
        }),
        pipeline: pipe("run", "run", "run", "run"),
      },
    },
    {
      id: "batch",
      title: "Two more appends, same task",
      narration:
        "Now we append two more items in the same synchronous task. Both land in the tree instantly — but the page still shows four rows and the pipeline is dark again. The browser will not render in the middle of your JavaScript.",
      frame: {
        tree: baseTree({
          extra: [
            n("li4", "<li>", { text: "Draft OKRs" }),
            n("li5", "<li>", { text: "File expenses", state: "new" }),
            n("li6", "<li>", { text: "1:1 with Sam", state: "new" }),
          ],
        }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p1", label: "Pay invoices" },
            { id: "p2", label: "Book flights" },
            { id: "p3", label: "Reply to Ana" },
            { id: "p4", label: "Draft OKRs" },
          ],
        }),
        pipeline: pipe("idle", "idle", "idle", "idle", "mid-task — rendering blocked"),
        callout: "list.append(li5, li6)  // same task",
      },
    },
    {
      id: "batch-frame",
      title: "One frame absorbs both",
      narration:
        "When the task ends and the next frame starts, a single style-layout-paint pass absorbs both insertions. N mutations in one task cost one pipeline run, not N. This automatic coalescing is why “just batch your DOM writes” is such durable advice.",
      frame: {
        tree: baseTree({
          extra: [
            n("li4", "<li>", { text: "Draft OKRs" }),
            n("li5", "<li>", { text: "File expenses" }),
            n("li6", "<li>", { text: "1:1 with Sam" }),
          ],
        }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p1", label: "Pay invoices" },
            { id: "p2", label: "Book flights" },
            { id: "p3", label: "Reply to Ana" },
            { id: "p4", label: "Draft OKRs" },
            { id: "p5", label: "File expenses", state: "new" },
            { id: "p6", label: "1:1 with Sam", state: "new" },
          ],
        }),
        pipeline: pipe("run", "run", "run", "run", "one pass for 2 insertions"),
      },
    },
    {
      id: "cost",
      title: "The bill",
      narration:
        "Final tally: three insertions cost two pipeline runs only because we let a frame slip between them — done in one task it would have been one. The mutation calls themselves were nearly free; the real cost lives in the rendering stages, and the browser already batches them for you.",
      frame: {
        tree: baseTree({
          extra: [
            n("li4", "<li>", { text: "Draft OKRs" }),
            n("li5", "<li>", { text: "File expenses" }),
            n("li6", "<li>", { text: "1:1 with Sam" }),
          ],
        }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p1", label: "Pay invoices" },
            { id: "p2", label: "Book flights" },
            { id: "p3", label: "Reply to Ana" },
            { id: "p4", label: "Draft OKRs" },
            { id: "p5", label: "File expenses" },
            { id: "p6", label: "1:1 with Sam" },
          ],
        }),
        pipeline: IDLE,
        cost: {
          title: "appendChild — cost sheet",
          rows: [
            { label: "DOM mutation calls", value: "3 (cheap: pointer splices + dirty bits)" },
            { label: "Style recalcs", value: "scoped to new nodes" },
            { label: "Layouts", value: "1 per frame, not per call" },
            { label: "Listeners lost", value: "0" },
          ],
        },
      },
    },
  ]);

  return {
    id: "append",
    label: "appendChild",
    steps,
    frames,
    panel: "page",
    source: [
      {
        title: "append.js",
        language: "js",
        code: `const li = document.createElement("li"); // heap only — free
li.textContent = "Draft OKRs";           // detached — still free

list.appendChild(li);   // splice + dirty bits; render waits

// Same task ⇒ same frame ⇒ ONE style/layout/paint pass:
list.append(li5, li6);`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Scenario B — removeChild & garbage collection                       */
/* ------------------------------------------------------------------ */

function scenarioRemove(): MScenario {
  const pageAfterRemove = basePage({
    rows: [
      { id: "p1", label: "Pay invoices" },
      { id: "p3", label: "Reply to Ana" },
    ],
  });

  const { steps, frames } = build([
    {
      id: "intro",
      title: "Removing a node",
      narration:
        "Back to three todos. “Book flights” is done — time to remove it. Removal looks like the mirror image of insertion, but it opens a question insertion never asks: what happens to the node's memory afterwards?",
      frame: { tree: baseTree(), heap: [], page: basePage(), pipeline: IDLE },
      highlight: ["li2"],
    },
    {
      id: "ref",
      title: "A variable takes a reference",
      narration:
        "Before removing, our code does const saved = list.children[1]. Innocent-looking — but that variable now holds a strong reference to the element. Remember it; it decides the node's fate later.",
      frame: {
        tree: baseTree(),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        callout: "const saved = list.children[1]",
      },
      highlight: ["li2"],
    },
    {
      id: "remove-call",
      title: "list.removeChild(saved)",
      narration:
        "removeChild unlinks the node: its parentNode becomes null, siblings re-link around it, and ancestors are marked dirty. Like appendChild, the call itself is cheap — flags now, rendering later.",
      frame: {
        tree: baseTree({ li2: { state: "dying" } }),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        callout: "list.removeChild(saved)",
      },
      highlight: ["li2"],
    },
    {
      id: "detached",
      title: "Detached — not destroyed",
      narration:
        "The li is out of the tree — but it has not been destroyed. It moved to the “detached” zone: a fully intact element object on the JS heap, children and all. removeChild even returns it, precisely so you can re-insert it elsewhere.",
      frame: {
        tree: baseTree({ li2: null }),
        heap: [{ id: "h1", label: "<li> “Book flights”", state: "alive", note: "detached; referenced by `saved`" }],
        page: basePage(),
        pipeline: IDLE,
      },
    },
    {
      id: "reflow",
      title: "The page reflows",
      narration:
        "Next frame: style recalc for affected siblings (that :last-child rule may now match a different element), then layout — the row below slides up to fill the gap — then paint of the changed region. The row disappears from the screen.",
      frame: {
        tree: baseTree({ li2: null }),
        heap: [{ id: "h1", label: "<li> “Book flights”", state: "alive", note: "detached; referenced by `saved`" }],
        page: pageAfterRemove,
        pipeline: pipe("run", "run", "run", "run", "siblings shift up"),
      },
    },
    {
      id: "gc-question",
      title: "Is it garbage?",
      narration:
        "Now the memory question. The garbage collector frees objects that are unreachable — nothing else. Our detached li is still reachable through the saved variable, so to the GC it is live data, indistinguishable from something you're about to use.",
      frame: {
        tree: baseTree({ li2: null }),
        heap: [{ id: "h1", label: "<li> “Book flights”", state: "leak", note: "reachable via `saved` → NOT collectable" }],
        page: pageAfterRemove,
        pipeline: IDLE,
        callout: "GC asks one question: reachable?",
      },
    },
    {
      id: "retained",
      title: "What a detached node retains",
      narration:
        "And it's never just one object. A detached element keeps alive its entire subtree, its attributes, its event listeners, and every closure those listeners capture. A single saved reference to a removed dialog can pin megabytes. DevTools' Memory panel calls these “Detached elements” for a reason.",
      frame: {
        tree: baseTree({ li2: null }),
        heap: [
          { id: "h1", label: "<li> “Book flights”", state: "leak", note: "retains: text node, listeners, closures…" },
        ],
        page: pageAfterRemove,
        pipeline: IDLE,
      },
    },
    {
      id: "release",
      title: "saved = null",
      narration:
        "We overwrite the variable. Now no reference chain from any GC root reaches the node — it has become unreachable. Note the subtlety: removal from the DOM did not make it garbage; dropping the last reference did.",
      frame: {
        tree: baseTree({ li2: null }),
        heap: [{ id: "h1", label: "<li> “Book flights”", state: "alive", note: "unreachable — eligible for GC" }],
        page: pageAfterRemove,
        pipeline: IDLE,
        callout: "saved = null",
      },
    },
    {
      id: "collected",
      title: "The GC collects it",
      narration:
        "On its next cycle, the collector marks reachable objects, doesn't reach our li, and reclaims it — element, text node, listener entries, all of it. There's no destructor and no exact moment you can observe; eligibility is what you control, collection is the engine's business.",
      frame: {
        tree: baseTree({ li2: null }),
        heap: [{ id: "h1", label: "<li> “Book flights”", state: "collected" }],
        page: pageAfterRemove,
        pipeline: IDLE,
      },
    },
    {
      id: "cost",
      title: "The bill",
      narration:
        "Removal's rendering cost mirrors insertion: one scoped pipeline pass. Its memory cost is entirely about references: an un-referenced removed node is reclaimed automatically; a referenced one lives on as a detached tree. Most “DOM leaks” are exactly this — caches, maps, or long-lived closures still pointing at removed elements.",
      frame: {
        tree: baseTree({ li2: null }),
        heap: [],
        page: pageAfterRemove,
        pipeline: IDLE,
        cost: {
          title: "removeChild — cost sheet",
          rows: [
            { label: "Pipeline", value: "1 scoped style/layout/paint pass" },
            { label: "No references kept", value: "node + subtree GC'd automatically" },
            { label: "Reference kept", value: "detached tree pinned on heap", bad: true },
            { label: "Classic leak sources", value: "caches, Maps, listener closures", bad: true },
          ],
        },
      },
    },
  ]);

  return {
    id: "remove",
    label: "removeChild + GC",
    steps,
    frames,
    panel: "page",
    source: [
      {
        title: "remove.js",
        language: "js",
        code: `const saved = list.children[1];  // strong reference!
list.removeChild(saved);         // detached, NOT destroyed

// saved still works — the whole subtree is alive:
saved.textContent;               // "Book flights"

// Only when the last reference dies does it become garbage:
saved = null;                    // now GC-eligible`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Scenario C — innerHTML vs textContent                               */
/* ------------------------------------------------------------------ */

function scenarioInnerHTML(): MScenario {
  const withListener = (o: BaseOpts = {}) => baseTree({ li1Listener: true, ...o });

  const { steps, frames } = build([
    {
      id: "intro",
      title: "One word needs to change",
      narration:
        "The task: change “Book flights” to “Book hotels”. One word. Note that the first item has a click listener attached — onItemClick. We'll try the tempting way first: rewrite the list with innerHTML.",
      frame: {
        tree: withListener(),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
      },
      highlight: ["li1", "li2"],
    },
    {
      id: "call",
      title: "list.innerHTML = “…”",
      narration:
        "We assign a string containing all three items — two unchanged, one edited. Here's the brutal truth about innerHTML: the browser cannot diff strings against trees. Assignment means: destroy every child, then parse the string from scratch. No matter how similar the result looks.",
      frame: {
        tree: withListener(),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        callout: "list.innerHTML = \"<li>Pay invoices</li><li>Book hotels</li>…\"",
      },
    },
    {
      id: "teardown",
      title: "Total teardown begins",
      narration:
        "All three li elements are marked for destruction — including the two that appear, character for character, in the new string. Watch the listener badge on the first item: onItemClick is attached to this specific element object, and this object is about to die.",
      frame: {
        tree: withListener({
          li1: { state: "dying", listenerDoomed: true },
          li2: { state: "dying" },
          li3: { state: "dying" },
        }),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        callout: "⚠ listener attached to a dying node",
      },
      highlight: ["li1", "li2", "li3"],
    },
    {
      id: "destroyed",
      title: "Old nodes destroyed — listener lost",
      narration:
        "Gone. Three elements and three text nodes detached and unreferenced — the GC will sweep them. The listener badge vanished with its element: addEventListener registrations belong to the object, not to the markup, and there is no way to transfer them to a lookalike.",
      frame: {
        tree: n("app", "<div id=app>", {}, [
          n("h1", "<h1>", { text: "Inbox" }),
          n("list", "<ul id=list>", {}, []),
          n("btn", "<button>", { text: "Refresh", listener: "onRefresh" }),
        ]),
        heap: [
          { id: "h1", label: "3 × <li> + text nodes", state: "collected", note: "unreferenced → swept" },
          { id: "h2", label: "onItemClick registration", state: "collected", note: "LOST with its element" },
        ],
        page: basePage(),
        pipeline: IDLE,
      },
    },
    {
      id: "parse",
      title: "The HTML parser runs",
      narration:
        "Now the string goes through the same machinery as page load: tokenizer, tree builder, character references, error recovery — the full HTML parsing algorithm, spun up for a one-word edit. This is real work proportional to the string, not to the change.",
      frame: {
        tree: n("app", "<div id=app>", {}, [
          n("h1", "<h1>", { text: "Inbox" }),
          n("list", "<ul id=list>", {}, []),
          n("btn", "<button>", { text: "Refresh", listener: "onRefresh" }),
        ]),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        callout: "tokenize → tree-build: <li>, #text, </li>, <li>, #text…",
      },
      inspectExtra: {
        parserWork: ["StartTag(li)", "Characters(Pay invoices)", "EndTag(li)", "StartTag(li)", "Characters(Book hotels)", "EndTag(li)", "StartTag(li)", "Characters(Reply to Ana)", "EndTag(li)"],
      },
    },
    {
      id: "rebuilt",
      title: "New identical-looking nodes",
      narration:
        "Three brand-new elements land in the tree. Two are pixel-perfect clones of nodes we just destroyed — same tag, same text, different object identity. And the first item has no listener anymore. The markup came back; the behavior didn't.",
      frame: {
        tree: baseTree({
          li1: { state: "new" },
          li2: { state: "new", text: "Book hotels" },
          li3: { state: "new" },
        }),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
      },
      highlight: ["li1", "li2", "li3"],
    },
    {
      id: "render",
      title: "Full subtree renders",
      narration:
        "Next frame: style resolves for all three new elements, the whole list lays out, and the full list area repaints. On the page, every row flashes — the renderer has no idea two of them “didn't really change”, because as far as the DOM is concerned, everything changed.",
      frame: {
        tree: baseTree({ li1: {}, li2: { text: "Book hotels" }, li3: {} }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p1b", label: "Pay invoices", state: "flash" },
            { id: "p2b", label: "Book hotels", state: "flash" },
            { id: "p3b", label: "Reply to Ana", state: "flash" },
          ],
        }),
        pipeline: pipe("run", "run", "run", "run", "entire list subtree"),
      },
    },
    {
      id: "broken",
      title: "The silent bug",
      narration:
        "Later, the user clicks “Pay invoices” — and nothing happens. The listener died with the old element, and no error will ever tell you. This innerHTML-eats-my-listeners bug is one of the most common causes of “it worked before the update” reports.",
      frame: {
        tree: baseTree({ li1: {}, li2: { text: "Book hotels" }, li3: {} }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p1b", label: "Pay invoices", state: "broken" },
            { id: "p2b", label: "Book hotels" },
            { id: "p3b", label: "Reply to Ana" },
          ],
        }),
        pipeline: IDLE,
        callout: "click → …nothing. Listener is gone.",
      },
    },
    {
      id: "tally-inner",
      title: "innerHTML: the bill",
      narration:
        "The receipt for one changed word: six nodes destroyed, a full parser run, six nodes rebuilt, one listener silently lost, and a whole-subtree render. Now let's rewind and pay the fair price instead.",
      frame: {
        tree: baseTree({ li1: {}, li2: { text: "Book hotels" }, li3: {} }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p1b", label: "Pay invoices", state: "broken" },
            { id: "p2b", label: "Book hotels" },
            { id: "p3b", label: "Reply to Ana" },
          ],
        }),
        pipeline: IDLE,
        cost: {
          title: "innerHTML — cost sheet",
          rows: [
            { label: "Nodes destroyed", value: "6 (3 li + 3 text)", bad: true },
            { label: "Parser", value: "full tokenize + tree-build", bad: true },
            { label: "Nodes created", value: "6", bad: true },
            { label: "Listeners lost", value: "1 (silently!)", bad: true },
            { label: "Render", value: "whole list subtree", bad: true },
          ],
        },
      },
    },
    {
      id: "rewind",
      title: "Take two: textContent",
      narration:
        "Rewind — original list, listener intact. This time we target the actual change: li2.textContent = “Book hotels”. The other two items won't even be touched.",
      frame: {
        tree: withListener(),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        callout: "items[1].textContent = \"Book hotels\"",
      },
      highlight: ["li2"],
    },
    {
      id: "swap",
      title: "One text node swaps",
      narration:
        "Setting textContent on the li replaces its single child text node with a new one. One tiny allocation, one pointer swap. No parser, no sibling teardown — and the listener on item 1 was never in danger because its element was never touched.",
      frame: {
        tree: withListener({ li2: { state: "updated", text: "Book hotels" } }),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
      },
      highlight: ["li2"],
    },
    {
      id: "cheap-render",
      title: "A tiny render",
      narration:
        "Next frame: no selector matching needed for a text swap — style is skipped (simplified: character data rarely affects matched rules). Layout re-measures one line box; paint touches one row's rectangle. Compare the lights with the innerHTML run.",
      frame: {
        tree: withListener({ li2: { text: "Book hotels" } }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p1", label: "Pay invoices" },
            { id: "p2", label: "Book hotels", state: "flash" },
            { id: "p3", label: "Reply to Ana" },
          ],
        }),
        pipeline: pipe("skip", "run", "run", "run", "one text box, one row's area"),
      },
    },
    {
      id: "compare",
      title: "Side by side",
      narration:
        "innerHTML: 12 node operations, a parser run, a lost listener, a full-subtree render. textContent: one text node and a one-row render. Rule of thumb: innerHTML is for building fresh markup once; for updates, mutate the specific thing that changed — or use a framework that does exactly that for you.",
      frame: {
        tree: withListener({ li2: { text: "Book hotels" } }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p1", label: "Pay invoices" },
            { id: "p2", label: "Book hotels" },
            { id: "p3", label: "Reply to Ana" },
          ],
        }),
        pipeline: IDLE,
        cost: {
          title: "innerHTML vs textContent",
          rows: [
            { label: "innerHTML", value: "6 destroyed + 6 built + parser + 1 listener lost", bad: true },
            { label: "textContent", value: "1 text node swapped" },
            { label: "innerHTML render", value: "whole subtree", bad: true },
            { label: "textContent render", value: "one row" },
          ],
        },
      },
    },
  ]);

  return {
    id: "innerhtml",
    label: "innerHTML vs textContent",
    steps,
    frames,
    panel: "page",
    source: [
      {
        title: "the-expensive-way.js",
        language: "js",
        code: `// Changes ONE word… by destroying and re-parsing EVERYTHING.
list.innerHTML = \`
  <li>Pay invoices</li>
  <li>Book hotels</li>
  <li>Reply to Ana</li>\`;
// – all old children destroyed (listeners lost, silently)
// – full HTML parser run over the string
// – 6 new nodes, full subtree style/layout/paint`,
      },
      {
        title: "the-cheap-way.js",
        language: "js",
        code: `// Touches exactly what changed:
list.children[1].textContent = "Book hotels";
// – one text node swapped
// – no parser, no listener loss, one-row render`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Scenario D — React reconciliation                                   */
/* ------------------------------------------------------------------ */

function scenarioReact(): MScenario {
  const fruits = ["🍎 Apple", "🍌 Banana", "🍒 Cherry", "🍇 Grape"];
  const keys = ["a", "b", "c", "d"];

  const realTree = (order: number[], states: Record<number, NodeState> = {}): MNode =>
    n("app", "<div id=app>", {}, [
      n("list", "<ul>", {}, order.map((i) =>
        n(`r${keys[i]}`, "<li>", { text: fruits[i], state: states[i] }),
      )),
    ]);

  const vrows = (
    order: number[],
    opts: { keyed?: boolean; states?: Record<number, VRow["state"]>; prefix?: string } = {},
  ): VRow[] =>
    order.map((i) => ({
      id: `${opts.prefix ?? "v"}${keys[i]}`,
      label: fruits[i],
      vkey: opts.keyed === false ? undefined : keys[i],
      state: opts.states?.[i],
    }));

  const pageFor = (order: number[], states: Record<number, PageItem["state"]> = {}): PageItem[] => [
    { id: "pt", kind: "title", label: "Fruits" },
    ...order.map((i): PageItem => ({ id: `p${keys[i]}`, kind: "row", label: fruits[i], state: states[i] })),
  ];

  const OLD = [0, 1, 2, 3];
  const NEW = [3, 0, 1, 2];

  const { steps, frames } = build([
    {
      id: "intro",
      title: "Why a virtual DOM?",
      narration:
        "React's bargain: describing UI as plain JS objects is cheap; touching the real DOM is expensive. So React keeps a lightweight “virtual DOM” — the ghost tree beside the real one — and on every render, diffs old ghost against new ghost to compute the minimal set of real mutations.",
      frame: {
        tree: realTree(OLD),
        heap: [],
        page: pageFor(OLD),
        pipeline: IDLE,
        vdomOld: vrows(OLD),
      },
    },
    {
      id: "setstate",
      title: "setState: move Grape first",
      narration:
        "The user pins Grape to the top. setState schedules a re-render — and note the pipeline: nothing lights up. State changes live entirely in JS-land until React decides to commit.",
      frame: {
        tree: realTree(OLD),
        heap: [],
        page: pageFor(OLD),
        pipeline: IDLE,
        vdomOld: vrows(OLD),
        callout: "setOrder([\"d\",\"a\",\"b\",\"c\"])",
      },
    },
    {
      id: "render",
      title: "Render: a new ghost tree",
      narration:
        "The component function re-runs and returns a fresh tree of element objects — Grape first. Building this tree meant allocating a handful of small JS objects. The real DOM hasn't heard a thing yet.",
      frame: {
        tree: realTree(OLD),
        heap: [],
        page: pageFor(OLD),
        pipeline: IDLE,
        vdomOld: vrows(OLD),
        vdomNew: vrows(NEW, { prefix: "w", states: { 3: "new", 0: "new", 1: "new", 2: "new" } }),
        callout: "render() → new vDOM (pure JS, no DOM cost)",
      },
    },
    {
      id: "diff-root",
      title: "Diff: walk both trees",
      narration:
        "Reconciliation walks the two ghost trees together. Same element type at the same position? Keep the underlying DOM node and diff the props. Different type? Tear down and rebuild that subtree. Here both roots are <ul> — keep, descend into children.",
      frame: {
        tree: realTree(OLD),
        heap: [],
        page: pageFor(OLD),
        pipeline: IDLE,
        vdomOld: vrows(OLD),
        vdomNew: vrows(NEW, { prefix: "w" }),
        diffOps: [{ op: "<ul> vs <ul> — same type, keep node, diff children", kind: "keep" }],
      },
    },
    {
      id: "keys",
      title: "Children have keys",
      narration:
        "The children carry keys: old order [a, b, c, d], new order [d, a, b, c]. Keys are identity tags — they let React ask “is this the same logical item?” instead of “is this the same position?”. That question is the whole difference between one move and four rewrites.",
      frame: {
        tree: realTree(OLD),
        heap: [],
        page: pageFor(OLD),
        pipeline: IDLE,
        vdomOld: vrows(OLD),
        vdomNew: vrows(NEW, { prefix: "w" }),
        callout: "old keys: [a b c d] → new keys: [d a b c]",
      },
    },
    {
      id: "match",
      title: "Match by key",
      narration:
        "React matches each new child to an old child by key: d exists in the old set — same item, just relocated. a, b and c match too, with identical props. Verdict: nothing changed content-wise; exactly one element needs to move.",
      frame: {
        tree: realTree(OLD),
        heap: [],
        page: pageFor(OLD),
        pipeline: IDLE,
        vdomOld: vrows(OLD, { states: { 3: "moved" } }),
        vdomNew: vrows(NEW, { prefix: "w", states: { 3: "moved" } }),
        diffOps: [
          { op: "key d: found in old children → MOVE", kind: "move" },
          { op: "keys a, b, c: same key, same props → no-op", kind: "keep" },
        ],
      },
    },
    {
      id: "patch-list",
      title: "The patch list: one operation",
      narration:
        "The entire diff of this reorder compiles down to a single real-DOM instruction: insertBefore(liGrape, liApple). That's the payoff of reconciliation — render whatever you like; commit only the delta.",
      frame: {
        tree: realTree(OLD, { 3: "updated" }),
        heap: [],
        page: pageFor(OLD),
        pipeline: IDLE,
        vdomOld: vrows(OLD),
        vdomNew: vrows(NEW, { prefix: "w" }),
        diffOps: [{ op: "COMMIT: list.insertBefore(liGrape, liApple)", kind: "move" }],
      },
    },
    {
      id: "commit",
      title: "Commit: one move, small render",
      narration:
        "Commit phase: the one insertBefore executes, the same element object slides to the top — its listeners, focus and any internal state ride along untouched. The pipeline runs once, scoped to the list.",
      frame: {
        tree: realTree(NEW, { 3: "updated" }),
        heap: [],
        page: pageFor(NEW, { 3: "new" }),
        pipeline: pipe("run", "run", "run", "run", "1 moved element"),
        vdomOld: vrows(NEW),
        diffOps: [{ op: "✓ committed: 1 insertBefore", kind: "move" }],
      },
    },
    {
      id: "nokey-intro",
      title: "Now delete the keys",
      narration:
        "Same reorder, but imagine the list rendered without stable keys (or the classic sin: key={index}). React falls back to comparing children position by position. Watch how the same one-item move becomes a rewrite of everything.",
      frame: {
        tree: realTree(OLD),
        heap: [],
        page: pageFor(OLD),
        pipeline: IDLE,
        vdomOld: vrows(OLD, { keyed: false }),
        vdomNew: vrows(NEW, { prefix: "w", keyed: false }),
        callout: "key = index → identity is “whatever sits at position i”",
      },
    },
    {
      id: "nokey-diff",
      title: "Index-by-index mismatch",
      narration:
        "Position 0: old says Apple, new says Grape — “different content, update it”. Position 1: Banana vs Apple — update. Position 2 and 3 — update, update. Every single comparison mismatches, because everything shifted by one.",
      frame: {
        tree: realTree(OLD),
        heap: [],
        page: pageFor(OLD),
        pipeline: IDLE,
        vdomOld: vrows(OLD, { keyed: false, states: { 0: "updated", 1: "updated", 2: "updated", 3: "updated" } }),
        vdomNew: vrows(NEW, { prefix: "w", keyed: false, states: { 3: "updated", 0: "updated", 1: "updated", 2: "updated" } }),
        diffOps: [
          { op: "pos 0: Apple → Grape — UPDATE", kind: "update" },
          { op: "pos 1: Banana → Apple — UPDATE", kind: "update" },
          { op: "pos 2: Cherry → Banana — UPDATE", kind: "update" },
          { op: "pos 3: Grape → Cherry — UPDATE", kind: "update" },
        ],
      },
    },
    {
      id: "nokey-commit",
      title: "Commit: every row patched",
      narration:
        "Four real-DOM text updates instead of one move — every row's content rewritten in place. Worse than the wasted work: if these rows held inputs, their values and focus would stay at their old positions while the labels shifted around them. That's the infamous un-keyed list bug.",
      frame: {
        tree: realTree(NEW, { 0: "updated", 1: "updated", 2: "updated", 3: "updated" }),
        heap: [],
        page: pageFor(NEW, { 3: "flash", 0: "flash", 1: "flash", 2: "flash" }),
        pipeline: pipe("run", "run", "run", "run", "4 rows repainted"),
        vdomOld: vrows(NEW, { keyed: false }),
        diffOps: [{ op: "✓ committed: 4 × set text (every row)", kind: "update" }],
      },
    },
    {
      id: "compare",
      title: "Keyed vs un-keyed",
      narration:
        "Same state change, radically different bills. Stable keys: 1 move, state preserved. Index keys: n updates, state mangled. Keys aren't a lint rule to silence — they are the identity signal the whole diff algorithm leans on.",
      frame: {
        tree: realTree(NEW),
        heap: [],
        page: pageFor(NEW),
        pipeline: IDLE,
        vdomOld: vrows(NEW),
        cost: {
          title: "Reorder of 4 items — cost sheet",
          rows: [
            { label: "Stable keys", value: "1 insertBefore; listeners/state preserved" },
            { label: "key={index}", value: "4 content updates", bad: true },
            { label: "key={index} + inputs", value: "values/focus desync from rows", bad: true },
            { label: "For 1,000 rows", value: "1 move vs 1,000 updates", bad: true },
          ],
        },
      },
    },
    {
      id: "honesty",
      title: "What we simplified",
      narration:
        "Honesty note: modern React (18+) runs this diff inside the Fiber architecture — interruptible units of work, priority lanes, concurrent features — and the child-reconciliation heuristic is O(n) with single-pass key maps, not a general tree-edit-distance. But the mental model you just watched — diff ghosts, commit minimal patches, identity via keys — is exactly the part that survives every React version.",
      frame: {
        tree: realTree(NEW),
        heap: [],
        page: pageFor(NEW),
        pipeline: IDLE,
        vdomOld: vrows(NEW),
      },
    },
  ]);

  return {
    id: "react",
    label: "React reconciliation",
    steps,
    frames,
    panel: "vdom",
    source: [
      {
        title: "Fruits.jsx",
        language: "tsx",
        code: `function Fruits({ order }) {
  return (
    <ul>
      {order.map((f) => (
        <li key={f.id}>{f.label}</li>   // stable key = identity
      ))}
    </ul>
  );
}
// Reorder with stable keys  → 1 × insertBefore
// Reorder with key={index}  → n × text updates,
//                             child state left behind`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Scenario E — MutationObserver                                       */
/* ------------------------------------------------------------------ */

function scenarioObserver(): MScenario {
  const obsTree = (o: BaseOpts = {}) => baseTree({ observed: true, ...o });

  const r1: MutRecord = { type: "childList", target: "<ul id=list>", detail: "+ <li> “Draft OKRs”" };
  const r2: MutRecord = { type: "attributes", target: "<button>", detail: "disabled: null → “”" };
  const r3: MutRecord = { type: "childList", target: "<ul id=list>", detail: "− <li> “Pay invoices”" };

  const { steps, frames } = build([
    {
      id: "intro",
      title: "Attaching an observer",
      narration:
        "MutationObserver is the DOM's change-notification system. We create one and observe div#app with { childList: true, attributes: true, subtree: true } — the eye badge marks the watched subtree. Note what we're promised: notifications, but not immediate ones.",
      frame: {
        tree: obsTree(),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        records: [],
        loop: { task: "idle", microtask: "idle" },
        callout: "observer.observe(app, { childList, attributes, subtree })",
      },
      highlight: ["app"],
    },
    {
      id: "task-start",
      title: "A task begins",
      narration:
        "A click handler starts running — a macrotask on the event loop, shown in the timing strip below. Inside it, our code will make three separate mutations. Keep an eye on when the observer's callback actually runs.",
      frame: {
        tree: obsTree(),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        records: [],
        loop: { task: "running", microtask: "idle" },
        callout: "onClick() { …three mutations… }",
      },
    },
    {
      id: "mut1",
      title: "Mutation 1: append",
      narration:
        "list.appendChild(newLi). The DOM changes instantly, and the engine queues a MutationRecord — type “childList”, one addedNode — into the observer's record queue. The callback does not run. We're still mid-task.",
      frame: {
        tree: obsTree({ extra: [n("li4", "<li>", { text: "Draft OKRs", state: "new" })] }),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        records: [r1],
        loop: { task: "running", microtask: "idle" },
      },
      highlight: ["li4"],
    },
    {
      id: "mut2",
      title: "Mutation 2: setAttribute",
      narration:
        "button.setAttribute(“disabled”, “”). A second record joins the queue — type “attributes”, with the attribute name and (because we asked) its old value. Still no callback. The queue is doing what queues do.",
      frame: {
        tree: obsTree({
          extra: [n("li4", "<li>", { text: "Draft OKRs" })],
          buttonAttr: "disabled",
        }),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        records: [r1, r2],
        loop: { task: "running", microtask: "idle" },
      },
      highlight: ["btn"],
    },
    {
      id: "mut3",
      title: "Mutation 3: remove",
      narration:
        "list.removeChild(firstLi). Record three: “childList” with one removedNode. Three DOM changes, three queued records, zero callback invocations. Imagine the alternative — a synchronous callback interrupting your code after every single mutation.",
      frame: {
        tree: obsTree({
          li1: { state: "dying" },
          extra: [n("li4", "<li>", { text: "Draft OKRs" })],
          buttonAttr: "disabled",
        }),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        records: [r1, r2, r3],
        loop: { task: "running", microtask: "idle" },
      },
      highlight: ["li1"],
    },
    {
      id: "task-end",
      title: "The task finishes",
      narration:
        "The click handler returns; the macrotask is done. Now the event loop performs its microtask checkpoint — and delivering mutation records is precisely a microtask. The observer's moment has come.",
      frame: {
        tree: obsTree({
          li1: null,
          extra: [n("li4", "<li>", { text: "Draft OKRs" })],
          buttonAttr: "disabled",
        }),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        records: [r1, r2, r3],
        loop: { task: "done", microtask: "idle" },
        callout: "task done → microtask checkpoint next",
      },
    },
    {
      id: "deliver",
      title: "One callback, three records",
      narration:
        "The callback fires once, receiving all three MutationRecords as an array. This batching is the design: your handler sees a coherent “everything that changed in that burst” instead of being pelted with interruptions. The records preserve exact order and details.",
      frame: {
        tree: obsTree({
          li1: null,
          extra: [n("li4", "<li>", { text: "Draft OKRs" })],
          buttonAttr: "disabled",
        }),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        records: [r1, r2, r3],
        recordsDelivered: true,
        loop: { task: "done", microtask: "running" },
        callout: "callback(records /* length: 3 */, observer)",
      },
    },
    {
      id: "records-detail",
      title: "Anatomy of a record",
      narration:
        "Each record carries type, target, addedNodes, removedNodes, attributeName, oldValue and sibling pointers — enough to reconstruct the change without re-walking the tree. Check the Inspect tab for the full array as the callback received it.",
      frame: {
        tree: obsTree({
          li1: null,
          extra: [n("li4", "<li>", { text: "Draft OKRs" })],
          buttonAttr: "disabled",
        }),
        heap: [],
        page: basePage(),
        pipeline: IDLE,
        records: [r1, r2, r3],
        recordsDelivered: true,
        loop: { task: "done", microtask: "running" },
      },
      inspectExtra: {
        recordAnatomy: {
          type: "childList | attributes | characterData",
          target: "the node whose children/attrs/data changed",
          addedNodes: "NodeList", removedNodes: "NodeList",
          attributeName: "for attributes type", oldValue: "if requested in config",
          previousSibling: "…", nextSibling: "…",
        },
      },
    },
    {
      id: "before-paint",
      title: "Before the pixels",
      narration:
        "Timing bonus: microtasks run after the task but before the browser renders. Our observer saw all three mutations before a single pixel changed — it could even make corrective DOM edits that land in the same frame. Only after the checkpoint does the pipeline run.",
      frame: {
        tree: obsTree({
          li1: null,
          extra: [n("li4", "<li>", { text: "Draft OKRs" })],
          buttonAttr: "disabled",
        }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p2", label: "Book flights" },
            { id: "p3", label: "Reply to Ana" },
            { id: "p4", label: "Draft OKRs", state: "new" },
          ],
          buttonState: "disabled",
        }),
        pipeline: pipe("run", "run", "run", "run", "after the microtask checkpoint"),
        records: [r1, r2, r3],
        recordsDelivered: true,
        loop: { task: "done", microtask: "done" },
      },
    },
    {
      id: "history",
      title: "Why not synchronous?",
      narration:
        "The predecessor, DOM Mutation Events (DOMNodeInserted and friends), fired synchronously on every mutation — each one interrupting the mutating code, defeating engine optimizations, and cascading horribly during bulk updates. They were so pathological they got deprecated; MutationObserver's async batching is the direct fix.",
      frame: {
        tree: obsTree({
          li1: null,
          extra: [n("li4", "<li>", { text: "Draft OKRs" })],
          buttonAttr: "disabled",
        }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p2", label: "Book flights" },
            { id: "p3", label: "Reply to Ana" },
            { id: "p4", label: "Draft OKRs" },
          ],
          buttonState: "disabled",
        }),
        pipeline: IDLE,
        records: [r1, r2, r3],
        recordsDelivered: true,
        loop: { task: "idle", microtask: "idle" },
      },
    },
    {
      id: "summary",
      title: "The observer's contract",
      narration:
        "The contract, distilled: mutate freely during a task; records accumulate; one callback per burst at the next microtask checkpoint, before rendering. Need the queue early? takeRecords() drains it synchronously. Done watching? disconnect() — observers hold their targets, so forgotten observers are another way to pin detached trees.",
      frame: {
        tree: obsTree({
          li1: null,
          extra: [n("li4", "<li>", { text: "Draft OKRs" })],
          buttonAttr: "disabled",
        }),
        heap: [],
        page: basePage({
          rows: [
            { id: "p2", label: "Book flights" },
            { id: "p3", label: "Reply to Ana" },
            { id: "p4", label: "Draft OKRs" },
          ],
          buttonState: "disabled",
        }),
        pipeline: IDLE,
        records: [],
        loop: { task: "idle", microtask: "idle" },
        cost: {
          title: "MutationObserver — timing sheet",
          rows: [
            { label: "3 mutations in one task", value: "1 callback, 3 records" },
            { label: "Delivery", value: "microtask — after task, before paint" },
            { label: "Mutation Events (legacy)", value: "3 sync interruptions", bad: true },
            { label: "Cleanup", value: "disconnect() or leak the subtree", bad: true },
          ],
        },
      },
    },
  ]);

  return {
    id: "observer",
    label: "MutationObserver",
    steps,
    frames,
    panel: "observer",
    source: [
      {
        title: "observer.js",
        language: "js",
        code: `const observer = new MutationObserver((records) => {
  // Called ONCE per burst, as a microtask —
  // after the mutating task, before rendering.
  console.log(records.length); // 3
});
observer.observe(app, {
  childList: true, attributes: true, subtree: true,
  attributeOldValue: true,
});

// One task, three mutations, zero interruptions:
list.appendChild(newLi);          // record 1 queued
button.setAttribute("disabled", ""); // record 2 queued
list.removeChild(list.firstElementChild); // record 3 queued
// …task ends → microtask checkpoint → callback([r1, r2, r3])`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */

export const SCENARIOS: MScenario[] = [
  scenarioAppend(),
  scenarioRemove(),
  scenarioInnerHTML(),
  scenarioReact(),
  scenarioObserver(),
];
