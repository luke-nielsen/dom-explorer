import type { SimStep, SourceSample } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Phase = "capture" | "target" | "bubble" | "none";

export interface TreeNodeDef {
  id: string;
  label: string;
  sub?: string;
  depth: number;
  /** horizontal position, 0–100 (%) */
  x: number;
  parent: string | null;
}

export interface ListenerDef {
  id: string;
  node: string;
  phase: "capture" | "bubble";
  name: string;
  action?: "stopPropagation" | "stopImmediatePropagation" | "preventDefault";
  /** shown on the badge tooltip */
  note?: string;
}

export interface LogEntry {
  id: string;
  text: string;
  kind: "capture" | "target" | "bubble" | "info" | "stop" | "default";
}

export interface EPFrame {
  orb: { node: string; phase: Phase } | null;
  orbDead: boolean;
  /** listener currently flashing */
  firing: string | null;
  fired: string[];
  /** listener id -> reason it was skipped */
  skipped: Record<string, string>;
  logs: LogEntry[];
  phaseLabel: string;
  defaultPrevented: boolean;
  stopped: boolean;
  /** emphasize the computed propagation path */
  pathHighlight: boolean;
  defaultAction: "pending" | "performed" | "prevented";
  /** delegation: show the target-matching panel */
  showMatch: boolean;
}

export interface EPScenario {
  id: string;
  label: string;
  nodes: TreeNodeDef[];
  listeners: ListenerDef[];
  target: string;
  /** root → target */
  path: string[];
  steps: SimStep[];
  frames: EPFrame[];
  source: SourceSample[];
  /** which "default action" widget to show in the side panel */
  defaultWidget: "checkbox" | "none";
  /** listeners on nodes that are not on the path (never receive the event) */
  offPath: string[];
}

/* ------------------------------------------------------------------ */
/* Step/frame builder                                                  */
/* ------------------------------------------------------------------ */

interface BuilderState {
  orb: EPFrame["orb"];
  orbDead: boolean;
  fired: string[];
  skipped: Record<string, string>;
  logs: LogEntry[];
  phaseLabel: string;
  defaultPrevented: boolean;
  stopped: boolean;
  defaultAction: EPFrame["defaultAction"];
}

class Sb {
  steps: SimStep[] = [];
  frames: EPFrame[] = [];
  private st: BuilderState = {
    orb: null,
    orbDead: false,
    fired: [],
    skipped: {},
    logs: [],
    phaseLabel: "—",
    defaultPrevented: false,
    stopped: false,
    defaultAction: "pending",
  };
  private logSeq = 0;

  constructor(
    private nodes: TreeNodeDef[],
    private listeners: ListenerDef[],
    private target: string,
    private path: string[],
  ) {}

  private nodeLabel(id: string) {
    return this.nodes.find((n) => n.id === id)?.label ?? id;
  }
  listener(id: string) {
    const l = this.listeners.find((l) => l.id === id);
    if (!l) throw new Error(`unknown listener ${id}`);
    return l;
  }

  moveOrb(node: string, phase: Phase, phaseLabel?: string) {
    this.st.orb = { node, phase };
    if (phaseLabel) this.st.phaseLabel = phaseLabel;
  }
  log(text: string, kind: LogEntry["kind"]) {
    this.st.logs = [...this.st.logs, { id: `log-${this.logSeq++}`, text, kind }];
  }
  fire(listenerId: string, logKind: LogEntry["kind"]) {
    const l = this.listener(listenerId);
    this.st.fired = [...this.st.fired, listenerId];
    this.log(`${this.nodeLabel(l.node)} → ${l.name}()`, logKind);
    if (l.action === "preventDefault") this.st.defaultPrevented = true;
    if (
      l.action === "stopPropagation" ||
      l.action === "stopImmediatePropagation"
    )
      this.st.stopped = true;
  }
  skip(listenerId: string, reason: string) {
    this.st.skipped = { ...this.st.skipped, [listenerId]: reason };
  }
  setDefault(v: EPFrame["defaultAction"]) {
    this.st.defaultAction = v;
  }
  killOrb() {
    this.st.orbDead = true;
  }

  step(
    id: string,
    title: string,
    narration: string,
    opts: {
      firing?: string | null;
      pathHighlight?: boolean;
      showMatch?: boolean;
      highlight?: string[];
      inspectExtra?: Record<string, unknown>;
      phaseLabel?: string;
    } = {},
  ) {
    if (opts.phaseLabel) this.st.phaseLabel = opts.phaseLabel;
    const s = this.st;
    const currentTarget = s.orb ? this.nodeLabel(s.orb.node) : null;
    const phaseConst =
      s.orb?.phase === "capture"
        ? "CAPTURING_PHASE (1)"
        : s.orb?.phase === "target"
          ? "AT_TARGET (2)"
          : s.orb?.phase === "bubble"
            ? "BUBBLING_PHASE (3)"
            : "NONE (0)";
    this.steps.push({
      id,
      title,
      narration,
      highlight: opts.highlight,
      inspect: {
        event: {
          type: "click",
          phase: phaseConst,
          currentTarget,
          target: this.nodeLabel(this.target),
          bubbles: true,
          cancelable: true,
          defaultPrevented: s.defaultPrevented,
          propagationStopped: s.stopped,
        },
        eventPath: this.path.map((id) => this.nodeLabel(id)),
        firedListeners: s.fired.map((fid) => {
          const l = this.listener(fid);
          return `${this.nodeLabel(l.node)} · ${l.name} (${l.phase})`;
        }),
        skippedListeners: Object.entries(s.skipped).map(([fid, reason]) => {
          const l = this.listener(fid);
          return `${this.nodeLabel(l.node)} · ${l.name} — ${reason}`;
        }),
        ...(opts.inspectExtra ?? {}),
      },
    });
    this.frames.push({
      orb: s.orb ? { ...s.orb } : null,
      orbDead: s.orbDead,
      firing: opts.firing ?? null,
      fired: [...s.fired],
      skipped: { ...s.skipped },
      logs: [...s.logs],
      phaseLabel: s.phaseLabel,
      defaultPrevented: s.defaultPrevented,
      stopped: s.stopped,
      pathHighlight: opts.pathHighlight ?? false,
      defaultAction: s.defaultAction,
      showMatch: opts.showMatch ?? false,
    });
  }
}

/* ------------------------------------------------------------------ */
/* Shared trees                                                        */
/* ------------------------------------------------------------------ */

const baseNodes = (targetLabel: string, targetSub?: string): TreeNodeDef[] => [
  { id: "window", label: "window", sub: "global object", depth: 0, x: 50, parent: null },
  { id: "document", label: "document", sub: "Document", depth: 1, x: 50, parent: "window" },
  { id: "html", label: "<html>", depth: 2, x: 50, parent: "document" },
  { id: "body", label: "<body>", depth: 3, x: 50, parent: "html" },
  { id: "card", label: "<div class=“card”>", depth: 4, x: 30, parent: "body" },
  { id: "target", label: targetLabel, sub: targetSub, depth: 5, x: 30, parent: "card" },
  { id: "aside", label: "<aside>", sub: "sibling branch", depth: 4, x: 72, parent: "body" },
  { id: "navlink", label: "<a class=“nav”>", depth: 5, x: 72, parent: "aside" },
];

const basePath = ["window", "document", "html", "body", "card", "target"];

const listNodes: TreeNodeDef[] = [
  { id: "window", label: "window", sub: "global object", depth: 0, x: 50, parent: null },
  { id: "document", label: "document", depth: 1, x: 50, parent: "window" },
  { id: "html", label: "<html>", depth: 2, x: 50, parent: "document" },
  { id: "body", label: "<body>", depth: 3, x: 50, parent: "html" },
  { id: "list", label: "<ul id=“todos”>", sub: "the delegate", depth: 4, x: 50, parent: "body" },
  { id: "li1", label: "<li> Water plants", depth: 5, x: 20, parent: "list" },
  { id: "li2", label: "<li> Ship the demo", depth: 5, x: 50, parent: "list" },
  { id: "li3", label: "<li> Review PR", depth: 5, x: 80, parent: "list" },
];

/* ------------------------------------------------------------------ */
/* Scenario A — plain propagation                                      */
/* ------------------------------------------------------------------ */

function scenarioBasic(): EPScenario {
  const nodes = baseNodes("<button>", "the target");
  const listeners: ListenerDef[] = [
    { id: "w-cap", node: "window", phase: "capture", name: "logEverything" },
    { id: "doc-cap", node: "document", phase: "capture", name: "securityGuard" },
    { id: "body-bub", node: "body", phase: "bubble", name: "analytics" },
    { id: "card-cap", node: "card", phase: "capture", name: "cardCapture" },
    { id: "card-bub", node: "card", phase: "bubble", name: "cardBubble" },
    { id: "btn-bub", node: "target", phase: "bubble", name: "onBuyClick", note: "registered first" },
    { id: "btn-cap", node: "target", phase: "capture", name: "buyCapture", note: "registered second" },
    { id: "aside-bub", node: "aside", phase: "bubble", name: "closeMenu" },
  ];
  const b = new Sb(nodes, listeners, "target", basePath);

  b.step(
    "intro",
    "A click lands",
    "The user clicks the Buy button. Before a single line of your JavaScript runs, the browser has work to do: it must decide which objects get to hear about this event, and in what order. That ordered journey is event propagation.",
    { highlight: ["target"] },
  );
  b.step(
    "path",
    "The path is computed first",
    "First, the browser walks the ancestor chain from the target up to the window and freezes it into the event path: window → document → html → body → div.card → button. Notice the <aside> branch is not on the path — its listener will never fire for this click.",
    { pathHighlight: true, highlight: basePath, inspectExtra: { note: "The path is a snapshot — moving nodes mid-dispatch does not change it." } },
  );

  b.moveOrb("window", "capture", "Capture phase");
  b.fire("w-cap", "capture");
  b.step(
    "cap-window",
    "Capture: window",
    "Phase 1 — capture. The event dives from the outside in, and window is first. Its capture listener logEverything fires. Capture listeners are registered with addEventListener(type, fn, { capture: true }) — most developers never use them, but they always run first.",
    { firing: "w-cap", highlight: ["window"] },
  );

  b.moveOrb("document", "capture");
  b.fire("doc-cap", "capture");
  b.step(
    "cap-document",
    "Capture: document",
    "The orb descends to document, whose capture listener securityGuard fires. Capture is a great place for cross-cutting concerns — you see every event before any deeply-nested handler can react to it, or stop it.",
    { firing: "doc-cap", highlight: ["document"] },
  );

  b.moveOrb("html", "capture");
  b.step(
    "cap-html",
    "Capture: html (pass-through)",
    "The <html> element has no capture listeners, so the event simply passes through. Every node on the path is visited whether or not it has listeners — dispatch is about the path, not about who registered.",
    { highlight: ["html"] },
  );

  b.moveOrb("body", "capture");
  b.step(
    "cap-body",
    "Capture: body (pass-through)",
    "<body> has a listener — but it's a bubble-phase listener (analytics). During the capture sweep it stays silent. The same node can be visited twice: once on the way down, once on the way up.",
    { highlight: ["body"] },
  );

  b.moveOrb("card", "capture");
  b.fire("card-cap", "capture");
  b.step(
    "cap-card",
    "Capture: div.card",
    "div.card has both flavors registered. Its capture listener cardCapture fires now; its bubble listener cardBubble must wait for the return trip. We are one hop from the target.",
    { firing: "card-cap", highlight: ["card"] },
  );

  b.moveOrb("target", "target", "Target phase");
  b.step(
    "at-target",
    "Target phase begins",
    "The orb reaches the button — phase 2, AT_TARGET. The button registered onBuyClick (bubble) first and buyCapture (capture) second. Which fires first? Since a 2021 spec change, capture listeners at the target fire before bubble listeners — registration order only breaks ties within each group.",
    { highlight: ["target"] },
  );

  b.fire("btn-cap", "target");
  b.step(
    "target-cap",
    "Target: buyCapture fires",
    "buyCapture fires first even though it was registered second, because it is a capture listener and the capture sweep reaches the target first. Older browsers used pure registration order here — worth knowing when you read old blog posts.",
    { firing: "btn-cap", highlight: ["target"] },
  );

  b.fire("btn-bub", "target");
  b.step(
    "target-bub",
    "Target: onBuyClick fires",
    "Now the bubble-flagged listener onBuyClick runs. At the target, event.target and event.currentTarget are the same object — the only moment in the whole journey where that is guaranteed.",
    { firing: "btn-bub", highlight: ["target"] },
  );

  b.moveOrb("card", "bubble", "Bubble phase");
  b.fire("card-bub", "bubble");
  b.step(
    "bub-card",
    "Bubble: div.card",
    "Phase 3 — bubble. The event retraces its path upward. div.card's bubble listener cardBubble fires; inside it, event.currentTarget is the card, but event.target is still the button. That distinction is the whole basis of event delegation.",
    { firing: "card-bub", highlight: ["card"] },
  );

  b.moveOrb("body", "bubble");
  b.fire("body-bub", "bubble");
  b.step(
    "bub-body",
    "Bubble: body",
    "Rising to <body>, the analytics listener finally gets its turn. One listener up here can observe clicks from the entire page — this is why analytics snippets attach high in the tree.",
    { firing: "body-bub", highlight: ["body"] },
  );

  b.moveOrb("window", "bubble");
  b.step(
    "bub-rest",
    "Bubble: html → document → window",
    "The orb rises through <html>, document and window. None of them registered bubble listeners — window's logEverything was capture-only — so the event completes its journey quietly. The <aside> branch never heard a thing.",
    { highlight: ["html", "document", "window"] },
  );

  b.moveOrb("window", "none", "Dispatch complete");
  b.step(
    "summary",
    "Journey complete",
    "Eight listeners were registered; seven were on the path and all seven fired, in a fully deterministic order: capture top-down, target, bubble bottom-up. The sibling's closeMenu never ran. This exact sequence happens for every single click on every page you have ever used.",
    {
      inspectExtra: {
        totals: { registered: 8, onPath: 7, fired: 7, neverEligible: ["<aside> · closeMenu"] },
      },
    },
  );

  return {
    id: "basic",
    label: "Plain propagation",
    nodes,
    listeners,
    target: "target",
    path: basePath,
    steps: b.steps,
    frames: b.frames,
    defaultWidget: "none",
    offPath: ["aside-bub"],
    source: [
      {
        title: "page.html",
        language: "html",
        code: `<body>
  <div class="card">
    <button id="buy">Buy</button>
  </div>
  <aside>
    <a class="nav">Menu</a>  <!-- not on the click's path -->
  </aside>
</body>`,
      },
      {
        title: "listeners.js",
        language: "js",
        code: `window.addEventListener("click", logEverything, { capture: true });
document.addEventListener("click", securityGuard, { capture: true });
document.body.addEventListener("click", analytics); // bubble (default)

card.addEventListener("click", cardCapture, { capture: true });
card.addEventListener("click", cardBubble);

// At the target, capture listeners fire before bubble listeners
// (spec change ~2021); registration order breaks ties within a group.
buy.addEventListener("click", onBuyClick);              // registered 1st
buy.addEventListener("click", buyCapture, { capture: true }); // 2nd, fires 1st

aside.addEventListener("click", closeMenu); // never fires for this click`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Scenario B — stopPropagation                                        */
/* ------------------------------------------------------------------ */

function scenarioStop(): EPScenario {
  const nodes = baseNodes("<button>", "the target");
  const listeners: ListenerDef[] = [
    { id: "w-cap", node: "window", phase: "capture", name: "logEverything" },
    { id: "doc-bub", node: "document", phase: "bubble", name: "docAnalytics" },
    { id: "body-bub", node: "body", phase: "bubble", name: "bodyAnalytics" },
    { id: "card-stop", node: "card", phase: "bubble", name: "cardHandler", action: "stopPropagation", note: "calls e.stopPropagation()" },
    { id: "card-2", node: "card", phase: "bubble", name: "cardCleanup", note: "same node, registered after" },
    { id: "btn-bub", node: "target", phase: "bubble", name: "onBuyClick" },
    { id: "aside-bub", node: "aside", phase: "bubble", name: "closeMenu" },
  ];
  const b = new Sb(nodes, listeners, "target", basePath);

  b.step(
    "intro",
    "The same click, one twist",
    "Same tree, same click — but this time div.card's handler calls event.stopPropagation(). Watch carefully who still fires and who gets silenced. The answer is more precise than “everything stops”.",
    { highlight: ["card"] },
  );
  b.step(
    "path",
    "Path computed as usual",
    "stopPropagation changes nothing about path computation. The full path window → … → button is built up front, exactly as before. The stop only takes effect during dispatch.",
    { pathHighlight: true, highlight: basePath },
  );

  b.moveOrb("window", "capture", "Capture phase");
  b.fire("w-cap", "capture");
  b.step(
    "cap-window",
    "Capture: window fires",
    "The capture dive begins normally — window's logEverything fires. A stop that happens later, during bubbling, cannot retroactively affect the capture phase. Order matters.",
    { firing: "w-cap", highlight: ["window"] },
  );

  b.moveOrb("card", "capture");
  b.step(
    "cap-dive",
    "Diving to the target",
    "document, html, body and div.card have no capture listeners this time, so the orb dives straight through them. Note that cardHandler — the one that will pull the emergency brake — is a bubble listener, so it hasn't run yet.",
    { highlight: ["document", "html", "body", "card"] },
  );

  b.moveOrb("target", "target", "Target phase");
  b.fire("btn-bub", "target");
  b.step(
    "target",
    "Target: onBuyClick fires",
    "At the target the button's own listener fires normally. The event is still perfectly healthy — nothing has been stopped yet.",
    { firing: "btn-bub", highlight: ["target"] },
  );

  b.moveOrb("card", "bubble", "Bubble phase");
  b.step(
    "bub-arrive",
    "Bubble: arriving at div.card",
    "The return trip begins. The event bubbles one hop up into div.card, whose listener list holds cardHandler and cardCleanup, in registration order. Dispatch starts working through that list.",
    { highlight: ["card"] },
  );

  b.fire("card-stop", "stop");
  b.step(
    "stop",
    "cardHandler calls stopPropagation()",
    "Bubbling up to div.card, cardHandler runs — and calls event.stopPropagation(). This sets the event's internal “stop propagation” flag. The event will not travel to any further node on the path… but we are not done with this node.",
    { firing: "card-stop", highlight: ["card"] },
  );

  b.fire("card-2", "bubble");
  b.step(
    "same-node",
    "cardCleanup STILL fires",
    "Surprise: cardCleanup fires anyway! stopPropagation stops the event from reaching other nodes, but the remaining listeners on the current node still run. To silence those too, you would need stopImmediatePropagation — that's the next scenario.",
    { firing: "card-2", highlight: ["card"] },
  );

  b.skip("body-bub", "propagation stopped at div.card");
  b.skip("doc-bub", "propagation stopped at div.card");
  b.killOrb();
  b.step(
    "orb-dies",
    "The event dies at div.card",
    "With div.card's listener list exhausted, dispatch checks the flag and halts. The orb dies here. bodyAnalytics and docAnalytics — grayed out below — will simply never be called. If your analytics mysteriously misses clicks, hunt for a stopPropagation downstream.",
    { highlight: ["body", "document"], inspectExtra: { note: "Skipped: body · bodyAnalytics, document · docAnalytics" } },
  );

  b.setDefault("performed");
  b.step(
    "default-still",
    "Default action still happens",
    "One more subtlety: stopPropagation does not cancel the browser's default action. If this button were a submit button, the form would still submit. Only preventDefault touches default behavior — the two are completely independent switches.",
  );

  b.step(
    "summary",
    "What stopPropagation really means",
    "Precise summary: stopPropagation lets every remaining listener on the current node finish, then prevents the event from visiting any further node on the path — in either direction. It does not cancel default actions, and it cannot undo listeners that already ran.",
    {
      inspectExtra: {
        totals: {
          fired: ["window · logEverything", "button · onBuyClick", "card · cardHandler", "card · cardCleanup"],
          skipped: ["body · bodyAnalytics", "document · docAnalytics"],
        },
      },
    },
  );

  return {
    id: "stop",
    label: "stopPropagation()",
    nodes,
    listeners,
    target: "target",
    path: basePath,
    steps: b.steps,
    frames: b.frames,
    defaultWidget: "none",
    offPath: ["aside-bub"],
    source: [
      {
        title: "listeners.js",
        language: "js",
        code: `card.addEventListener("click", function cardHandler(e) {
  e.stopPropagation();      // no further NODES will be visited…
  doCardThing(e);
});
card.addEventListener("click", cardCleanup); // …but THIS still fires
                                             // (same node, already queued)

document.body.addEventListener("click", bodyAnalytics); // never fires
document.addEventListener("click", docAnalytics);       // never fires`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Scenario C — stopImmediatePropagation                               */
/* ------------------------------------------------------------------ */

function scenarioStopImmediate(): EPScenario {
  const nodes = baseNodes("<button>", "the target");
  const listeners: ListenerDef[] = [
    { id: "body-bub", node: "body", phase: "bubble", name: "bodyAnalytics" },
    { id: "card-imm", node: "card", phase: "bubble", name: "validate", action: "stopImmediatePropagation", note: "calls e.stopImmediatePropagation()" },
    { id: "card-2", node: "card", phase: "bubble", name: "trackClick", note: "same node, registered after" },
    { id: "btn-bub", node: "target", phase: "bubble", name: "onBuyClick" },
    { id: "aside-bub", node: "aside", phase: "bubble", name: "closeMenu" },
  ];
  const b = new Sb(nodes, listeners, "target", basePath);

  b.step(
    "intro",
    "The nuclear option",
    "Last scenario, stopPropagation let a second listener on the same node sneak through. div.card again has two bubble listeners — validate, then trackClick — but this time validate calls stopImmediatePropagation. Same setup, harsher brake.",
    { highlight: ["card"] },
  );
  b.step(
    "path",
    "Path computed",
    "The propagation path is frozen exactly as always. The difference between the two stop methods only shows up in which listeners dispatch is still willing to invoke.",
    { pathHighlight: true, highlight: basePath },
  );

  b.moveOrb("card", "capture", "Capture phase");
  b.step(
    "cap-dive",
    "Capture: a quiet dive",
    "No capture listeners anywhere this time, so the orb dives from window through document, html and body without firing anything. Both of div.card's listeners are bubble-phase — they wait for the return trip.",
    { highlight: ["window", "document", "html", "body", "card"] },
  );

  b.moveOrb("target", "target", "Target phase");
  b.fire("btn-bub", "target");
  b.step(
    "target",
    "Target: onBuyClick fires",
    "At the button, onBuyClick fires normally. The event is healthy, both flags false. Now the return trip begins — and div.card is the first stop.",
    { firing: "btn-bub", highlight: ["target"] },
  );

  b.moveOrb("card", "bubble", "Bubble phase");
  b.step(
    "bub-arrive",
    "Bubble: arriving at div.card",
    "The event bubbles into div.card, which has two bubble listeners queued in registration order: validate first, trackClick second. Dispatch will invoke them one by one from the node's listener list — unless something interrupts that list mid-flight.",
    { highlight: ["card"] },
  );

  b.fire("card-imm", "stop");
  b.step(
    "immediate",
    "validate calls stopImmediatePropagation()",
    "validate runs and calls event.stopImmediatePropagation(). This sets both internal flags: “stop propagation” and “stop immediate propagation”. Dispatch will not visit another node — and it will not even finish this node's own listener list.",
    { firing: "card-imm", highlight: ["card"] },
  );

  b.skip("card-2", "stopImmediatePropagation — same node, later in registration order");
  b.step(
    "same-node-skipped",
    "trackClick is skipped — same node!",
    "Here's the contrast with the previous scenario: trackClick lives on the very same div.card, yet it is skipped. stopImmediatePropagation cuts off the remaining listeners on the current node too. “Immediate” refers to stopping immediately, mid-list.",
    { highlight: ["card"] },
  );

  b.skip("body-bub", "propagation stopped at div.card");
  b.killOrb();
  b.step(
    "orb-dies",
    "And the rest of the path, of course",
    "Everything a plain stopPropagation would skip is also skipped: bodyAnalytics never fires and the orb dies at div.card. stopImmediatePropagation is a strict superset of stopPropagation.",
    { highlight: ["body"] },
  );

  b.setDefault("performed");
  b.step(
    "compare",
    "The two brakes, side by side",
    "stopPropagation: finish this node's listeners, visit no other nodes. stopImmediatePropagation: stop mid-list, right now. Neither cancels the default action. Use the immediate form sparingly — it silently breaks listeners other code registered on the same element, which is miserable to debug.",
    {
      inspectExtra: {
        comparison: {
          stopPropagation: { remainingOnSameNode: "still fire", otherNodes: "skipped", defaultAction: "still happens" },
          stopImmediatePropagation: { remainingOnSameNode: "SKIPPED", otherNodes: "skipped", defaultAction: "still happens" },
        },
      },
    },
  );

  b.step(
    "summary",
    "When would you use it?",
    "Legitimate uses are rare: analytics shims that must guarantee exclusivity, or a polyfill suppressing duplicate synthetic events. If you reach for it in app code, it usually means two handlers are fighting over one element — better to refactor than to silence.",
  );

  return {
    id: "immediate",
    label: "stopImmediatePropagation()",
    nodes,
    listeners,
    target: "target",
    path: basePath,
    steps: b.steps,
    frames: b.frames,
    defaultWidget: "none",
    offPath: ["aside-bub"],
    source: [
      {
        title: "listeners.js",
        language: "js",
        code: `card.addEventListener("click", function validate(e) {
  e.stopImmediatePropagation(); // stop mid-list, right now
});
card.addEventListener("click", trackClick);
// ^ SKIPPED — even though it's on the same element.
//   (Plain stopPropagation would have let it run.)

document.body.addEventListener("click", bodyAnalytics); // skipped too`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Scenario D — preventDefault                                         */
/* ------------------------------------------------------------------ */

function scenarioPreventDefault(): EPScenario {
  const nodes = baseNodes("<input type=checkbox>", "the target");
  const listeners: ListenerDef[] = [
    { id: "w-cap", node: "window", phase: "capture", name: "logEverything" },
    { id: "doc-bub", node: "document", phase: "bubble", name: "docAnalytics" },
    { id: "box-bub", node: "target", phase: "bubble", name: "onBoxClick" },
    { id: "card-prevent", node: "card", phase: "bubble", name: "guardTerms", action: "preventDefault", note: "calls e.preventDefault()" },
    { id: "aside-bub", node: "aside", phase: "bubble", name: "closeMenu" },
  ];
  const b = new Sb(nodes, listeners, "target", basePath);

  b.step(
    "intro",
    "Clicking a checkbox",
    "The target is now a checkbox — an element with a built-in default action: clicking it toggles its checked state. Our card's handler will call preventDefault(). The big question: does that stop the event's journey? Watch the orb.",
    { highlight: ["target"] },
  );
  b.step(
    "path",
    "Path computed, checkbox unchecked",
    "The path is computed as always. Note the Default Action panel on the right: the checkbox's toggle is pending — the browser performs default actions after dispatch finishes, precisely so your listeners get a chance to cancel them.",
    { pathHighlight: true, highlight: basePath },
  );

  b.moveOrb("window", "capture", "Capture phase");
  b.fire("w-cap", "capture");
  b.step(
    "cap-window",
    "Capture: window fires",
    "The capture sweep starts at window and its listener fires. Everything is normal so far — preventDefault hasn't been called yet, and even when it is, it won't touch propagation.",
    { firing: "w-cap", highlight: ["window"] },
  );

  b.moveOrb("card", "capture");
  b.step(
    "cap-dive",
    "Diving to the checkbox",
    "No more capture listeners on the way down; the orb passes document, html, body and div.card and reaches the checkbox.",
    { highlight: ["document", "html", "body", "card"] },
  );

  b.moveOrb("target", "target", "Target phase");
  b.fire("box-bub", "target");
  b.step(
    "target",
    "Target: onBoxClick fires",
    "The checkbox's own listener fires. Interesting detail: at this moment event.defaultPrevented is still false, and the checkbox is still unchecked — the visual toggle you're used to seeing happens after dispatch, not during.",
    { firing: "box-bub", highlight: ["target"] },
  );

  b.moveOrb("card", "bubble", "Bubble phase");
  b.fire("card-prevent", "default");
  b.step(
    "prevent",
    "guardTerms calls preventDefault()",
    "Bubbling into div.card, guardTerms decides the user hasn't accepted the terms and calls event.preventDefault(). This flips exactly one flag: canceled. Look at the orb — it is alive and well, and keeps climbing.",
    { firing: "card-prevent", highlight: ["card"] },
  );

  b.moveOrb("document", "bubble");
  b.fire("doc-bub", "bubble");
  b.step(
    "bub-doc",
    "Propagation continues — document fires",
    "Proof that preventDefault does not stop propagation: docAnalytics on document fires normally, with event.defaultPrevented now reading true. Ancestor listeners can even inspect that flag to react to cancellations.",
    { firing: "doc-bub", highlight: ["document"] },
  );

  b.moveOrb("window", "bubble");
  b.step(
    "bub-window",
    "The full journey completes",
    "The orb rises through window and the dispatch completes — every node on the path was visited, exactly as in the plain scenario. preventDefault and stopPropagation are orthogonal: one cancels the browser's follow-up, the other halts the tour.",
    { highlight: ["window"] },
  );

  b.setDefault("prevented");
  b.step(
    "default-canceled",
    "Default action: CANCELED",
    "Now, after dispatch, the browser consults the canceled flag before performing the default action — and finds it set. The checkbox does not become checked. No toggle, no change event. The panel shows the native behavior struck through.",
    { highlight: ["target"] },
  );

  b.step(
    "counterfactual",
    "Without preventDefault…",
    "Had guardTerms not called preventDefault, this is the moment the checkbox would have flipped to checked and a change event would have fired. Same listeners, same order, same journey — only the epilogue differs.",
  );

  b.step(
    "cancelable",
    "Only cancelable events listen",
    "One caveat: preventDefault only works when event.cancelable is true. Click is cancelable; so is submit. But a scroll event dispatched from a passive listener is not — the browser already promised the compositor it would scroll. That's the passive-listener story in the Internals tab.",
  );

  b.step(
    "summary",
    "Two independent switches",
    "Mental model: every event carries two independent switches. stopPropagation controls where the event goes. preventDefault controls what the browser does afterwards. You can flip either, both, or neither — they never imply each other.",
    {
      inspectExtra: {
        flags: { propagationStopped: false, defaultPrevented: true, journeyCompleted: true, checkboxToggled: false },
      },
    },
  );

  return {
    id: "prevent",
    label: "preventDefault()",
    nodes,
    listeners,
    target: "target",
    path: basePath,
    steps: b.steps,
    frames: b.frames,
    defaultWidget: "checkbox",
    offPath: ["aside-bub"],
    source: [
      {
        title: "listeners.js",
        language: "js",
        code: `checkbox.addEventListener("click", onBoxClick);

card.addEventListener("click", function guardTerms(e) {
  if (!termsAccepted) {
    e.preventDefault();  // checkbox will NOT toggle…
  }                      // …but the event keeps bubbling!
});

document.addEventListener("click", (e) => {
  docAnalytics(e);
  e.defaultPrevented;    // → true: ancestors can see the flag
});`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Scenario E — event delegation                                       */
/* ------------------------------------------------------------------ */

function scenarioDelegation(): EPScenario {
  const nodes = listNodes;
  const path = ["window", "document", "html", "body", "list", "li2"];
  const listeners: ListenerDef[] = [
    { id: "list-bub", node: "list", phase: "bubble", name: "onTodoClick", note: "one listener for every <li>" },
  ];
  const b = new Sb(nodes, listeners, "li2", path);

  b.step(
    "intro",
    "A list with zero item listeners",
    "A todo list where the items themselves have no listeners at all. Instead, one bubble listener sits on the <ul>. This pattern — event delegation — exploits everything you've learned: bubbling guarantees the parent hears every child's click.",
    { highlight: ["list"] },
  );
  b.step(
    "why",
    "Why bother?",
    "Imagine 1,000 rows. Attaching 1,000 listeners means 1,000 closures kept alive on the heap, re-attached every time you re-render the list. One delegated listener costs one closure, forever, no matter how many rows come and go.",
    { highlight: ["li1", "li2", "li3"] },
  );

  b.step(
    "click",
    "The user clicks item 2",
    "The user clicks “Ship the demo”. The browser computes the path down to that exact <li> — window → document → html → body → ul → li. The <li> is the target even though it has no listeners.",
    { pathHighlight: true, highlight: path },
  );

  b.moveOrb("li2", "target", "Target phase");
  b.step(
    "target-silent",
    "Target phase: silence",
    "The orb dives through the capture phase (nothing registered) and arrives at the target <li>. Target phase… and nothing fires, because the item has no listeners. That's fine — the event doesn't care. It moves on.",
    { highlight: ["li2"] },
  );

  b.moveOrb("list", "bubble", "Bubble phase");
  b.fire("list-bub", "bubble");
  b.step(
    "delegate-fires",
    "Bubble: the delegate hears it",
    "One hop up, the event bubbles into <ul> and onTodoClick fires. Inside the handler, event.currentTarget is the <ul> (where the listener lives) but event.target is the exact <li> the user clicked. That's all the information we need.",
    { firing: "list-bub", highlight: ["list"] },
  );

  b.step(
    "matching",
    "Matching event.target",
    "The handler runs e.target.closest(“li”) to find which item was clicked — closest() also handles clicks on nested spans or icons inside the row. It matches li #2, and the handler toggles that todo. One function, any row.",
    { showMatch: true, highlight: ["li2", "list"], inspectExtra: { matched: "<li> Ship the demo", via: "e.target.closest(\"li\")" } },
  );

  b.moveOrb("window", "bubble");
  b.step(
    "bub-rest",
    "The event finishes its climb",
    "The event continues to body, document and window as usual — delegation doesn't consume it. Other delegates higher up (analytics on body, say) would still hear the same click.",
    { highlight: ["body", "document", "window"] },
  );

  b.step(
    "dynamic",
    "New rows work for free",
    "Suppose the app later appends a fourth <li>. With per-item listeners you'd have to remember to attach one — the classic “my new rows don't respond” bug. With delegation there is nothing to do: the new item's clicks bubble into the same <ul> listener automatically.",
    { highlight: ["list"] },
  );

  b.step(
    "memory",
    "The memory math",
    "For n rows: per-item wiring costs n listener registrations and n closures, plus re-wiring on every render. Delegation costs exactly 1, amortized over the life of the list. React's synthetic event system delegates for the same reason — it listens at the root and routes by target.",
    {
      inspectExtra: {
        memory: {
          perItemListeners: { registrations: "n (1,000 for 1,000 rows)", closuresRetained: "n", onRerender: "re-attach all" },
          delegation: { registrations: 1, closuresRetained: 1, onRerender: "nothing to do" },
        },
      },
    },
  );

  b.step(
    "summary",
    "Delegation, distilled",
    "Delegation = one bubble listener on a stable ancestor + event.target matching. It saves memory, survives re-renders, and handles dynamic children for free. Its only blind spot: events that don't bubble, like focus and blur — for those, use their bubbling twins focusin and focusout, or capture.",
  );

  return {
    id: "delegate",
    label: "Event delegation",
    nodes,
    listeners,
    target: "li2",
    path,
    steps: b.steps,
    frames: b.frames,
    defaultWidget: "none",
    offPath: [],
    source: [
      {
        title: "delegation.js",
        language: "js",
        code: `// ONE listener for the whole list — items have none.
list.addEventListener("click", function onTodoClick(e) {
  const li = e.target.closest("li");  // which row was clicked?
  if (!li || !list.contains(li)) return;
  toggleTodo(li.dataset.id);
});

// Rows added later Just Work — nothing to re-attach:
list.append(makeTodoRow("Write more tests"));`,
      },
      {
        title: "the-naive-way.js",
        language: "js",
        code: `// n rows → n listeners → n closures on the heap,
// re-attached on every render. Don't do this for big lists.
for (const li of list.querySelectorAll("li")) {
  li.addEventListener("click", () => toggleTodo(li.dataset.id));
}`,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */

export const SCENARIOS: EPScenario[] = [
  scenarioBasic(),
  scenarioStop(),
  scenarioStopImmediate(),
  scenarioPreventDefault(),
  scenarioDelegation(),
];
