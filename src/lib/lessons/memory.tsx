import { useRef, useState } from "react";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ------------------------------------------------------------------ */
/* Demo 1 — simulated heap: leak vs cleanup                            */
/* ------------------------------------------------------------------ */

interface HeapPoint {
  retained: number;
  garbage: number;
}

interface DetachedNode {
  id: number;
  leaked: boolean;
}

function LeakSimulatorDemo() {
  const [history, setHistory] = useState<HeapPoint[]>([{ retained: 12, garbage: 0 }]);
  const [nodes, setNodes] = useState<DetachedNode[]>([]);
  const idRef = useRef(0);

  const last = history[history.length - 1];
  const push = (p: HeapPoint) => setHistory((h) => [...h.slice(-27), p]);

  const doWork = (leaky: boolean) => {
    const spike = { retained: last.retained, garbage: last.garbage + 8 };
    if (leaky) {
      // work result is retained forever (e.g. pushed into a global cache)
      push({ retained: last.retained + 8, garbage: last.garbage + 2 });
      setNodes((n) => [...n.slice(-35), { id: idRef.current++, leaked: true }]);
    } else {
      // temporary allocations become garbage, collectible later
      push(spike);
      setNodes((n) => [...n.slice(-35), { id: idRef.current++, leaked: false }]);
    }
  };

  const gc = () => {
    push({ retained: last.retained, garbage: 0 });
    setNodes((n) => n.filter((d) => d.leaked));
  };

  const reset = () => {
    setHistory([{ retained: 12, garbage: 0 }]);
    setNodes([]);
  };

  const MAX = 160;
  const total = last.retained + last.garbage;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => doWork(false)}
          className="rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5"
        >
          Handle request (clean)
        </button>
        <button
          onClick={() => doWork(true)}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black"
          style={{ background: "var(--accent)" }}
        >
          Handle request (leaky)
        </button>
        <button
          onClick={gc}
          className="rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5"
        >
          ♻ Run GC
        </button>
        <button
          onClick={reset}
          className="ml-auto rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:bg-white/5"
        >
          Reset
        </button>
      </div>

      {/* Heap chart */}
      <div className="rounded-lg border border-line bg-black/30 p-3">
        <div className="mb-1 flex justify-between font-mono text-[10px] text-muted">
          <span>simulated heap over time</span>
          <span>
            retained{" "}
            <strong style={{ color: "var(--accent)" }}>{last.retained} MB</strong> · garbage{" "}
            <strong className="text-neutral-400">{last.garbage} MB</strong> · total {total} MB
          </span>
        </div>
        <div className="flex h-28 items-end gap-[3px]">
          {history.map((p, i) => (
            <div
              key={i}
              className="flex flex-1 flex-col justify-end gap-[1px]"
              style={{ minWidth: 4 }}
            >
              <div
                className="w-full rounded-t-sm bg-neutral-500/60 transition-all duration-300"
                style={{ height: `${(p.garbage / MAX) * 100}%` }}
              />
              <div
                className="w-full rounded-t-sm transition-all duration-300"
                style={{
                  height: `${(p.retained / MAX) * 100}%`,
                  background: "var(--accent)",
                  opacity: 0.85,
                }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-4 font-mono text-[9px] text-muted">
          <span>
            <span style={{ color: "var(--accent)" }}>■</span> retained (roots can reach it)
          </span>
          <span>
            <span className="text-neutral-400">■</span> garbage (unreachable, awaiting GC)
          </span>
        </div>
      </div>

      {/* Detached-node visual */}
      <div className="rounded-lg border border-line bg-black/30 p-3">
        <div className="mb-2 font-mono text-[10px] text-muted">
          DOM nodes created by each request (leaked ones stay referenced after removal)
        </div>
        <div className="flex min-h-[22px] flex-wrap gap-1">
          {nodes.map((n) => (
            <span
              key={n.id}
              title={n.leaked ? "detached but still referenced — leaked" : "collectible"}
              className="inline-block h-4 w-4 rounded-sm transition-all duration-300"
              style={{
                background: n.leaked ? "transparent" : "rgba(163,163,163,0.35)",
                border: n.leaked ? "1.5px solid var(--accent)" : "1px solid transparent",
              }}
            />
          ))}
          {nodes.length === 0 && (
            <span className="font-mono text-[10px] text-muted/50">(none yet)</span>
          )}
        </div>
      </div>

      <p className="text-xs text-muted">
        Clean requests make the gray band grow — and GC flattens it back down. Leaky requests
        grow the accent band, and <em>no amount of GC</em> will shrink it: the collector is
        working perfectly, it just refuses to free what you can still reach. A real leak looks
        exactly like this sawtooth-with-a-rising-floor in the DevTools memory timeline.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 2 — a real detached-DOM leak                                   */
/* ------------------------------------------------------------------ */

const BATCH = 2000;

function readHeapBytes(): number | null {
  const perf = performance as Performance & {
    memory?: { usedJSHeapSize: number };
  };
  return perf.memory ? perf.memory.usedJSHeapSize : null;
}

function DetachedDomExperiment() {
  const holder = useRef<HTMLElement[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const [keep, setKeep] = useState(true);
  const [retained, setRetained] = useState(0);
  const [batches, setBatches] = useState(0);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [heap, setHeap] = useState<number | null>(null);

  const refresh = () => setHeap(readHeapBytes());

  const build = () => {
    const t0 = performance.now();
    const container = document.createElement("div");
    for (let i = 0; i < BATCH; i++) {
      const el = document.createElement("div");
      el.className = "leak-row";
      el.textContent = `row ${i} · ${"payload-".repeat(24)}`;
      container.appendChild(el);
    }
    // Attach to the live document, then detach — these are real DOM nodes.
    stage.current?.appendChild(container);
    container.remove();
    if (keep) {
      holder.current.push(...(Array.from(container.children) as HTMLElement[]));
    }
    setLastMs(performance.now() - t0);
    setBatches((b) => b + 1);
    setRetained(holder.current.length);
    refresh();
  };

  const release = () => {
    holder.current = [];
    setRetained(0);
    refresh();
  };

  return (
    <div className="space-y-4">
      <div ref={stage} className="hidden" aria-hidden />
      <p className="text-xs text-muted">
        Each click creates <strong>{BATCH.toLocaleString()} real DOM nodes</strong>, inserts
        them into this document, then removes them. With <em>keep references</em> on, the
        nodes go into a plain array — classic detached-DOM leak. Toggle it off, or hit
        release, and the same workload leaks nothing.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={build}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black"
          style={{ background: "var(--accent)" }}
        >
          Create + detach {BATCH.toLocaleString()} nodes
        </button>
        <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs">
          <input
            type="checkbox"
            checked={keep}
            onChange={(e) => setKeep(e.target.checked)}
            className="accent-current"
          />
          keep references (leak)
        </label>
        <button
          onClick={release}
          disabled={retained === 0}
          className="rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5 disabled:opacity-30"
        >
          Release array → collectible
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg border border-line bg-black/30 p-2 text-center">
          <div className="font-mono text-lg" style={{ color: "var(--accent)" }}>
            {retained.toLocaleString()}
          </div>
          <div className="text-[10px] text-muted">detached nodes retained</div>
        </div>
        <div className="rounded-lg border border-line bg-black/30 p-2 text-center">
          <div className="font-mono text-lg">{batches}</div>
          <div className="text-[10px] text-muted">batches created</div>
        </div>
        <div className="rounded-lg border border-line bg-black/30 p-2 text-center">
          <div className="font-mono text-lg">{lastMs === null ? "—" : `${lastMs.toFixed(1)} ms`}</div>
          <div className="text-[10px] text-muted">last batch build time</div>
        </div>
        <div className="rounded-lg border border-line bg-black/30 p-2 text-center">
          <div className="font-mono text-lg">
            {heap === null ? "n/a" : `${(heap / 1048576).toFixed(1)} MB`}
          </div>
          <div className="text-[10px] text-muted">JS heap (Chrome only)</div>
        </div>
      </div>
      <p className="text-xs text-muted">
        Run several leaky batches and watch the heap number climb; release, wait a moment,
        and run a clean batch — the collector reclaims the detached trees once nothing
        reaches them. (Heap size comes from the non-standard{" "}
        <code>performance.memory</code>, so it only appears in Chromium, and GC runs on its
        own schedule — the drop isn&apos;t always instant.)
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The lesson                                                          */
/* ------------------------------------------------------------------ */

export const lesson: Lesson = {
  ...lessonMeta("memory"),
  relatedModules: ["javascript", "dom-mutations"],
  sections: [
    {
      kind: "text",
      heading: "Two territories: stack and heap",
      body: [
        "JavaScript memory lives in two very different places. The **call stack** holds execution frames — one per active function call — and each frame's local slots. Stack memory is gloriously cheap: allocation is a pointer bump, deallocation is popping the frame, and it happens thousands of times per second without anyone noticing.",
        "Everything else — objects, arrays, functions, strings, closures' captured environments — lives on the **heap**. Heap allocations have no natural end-of-life: an object created inside a function can outlive that function by hours if something still points to it. Your variables never *contain* objects; they contain **references** into the heap. `const a = b` copies a reference, not an object — which is why two variables can watch each other's mutations, and why 'who still references this?' is the central question of this whole lesson.",
      ],
    },
    {
      kind: "code",
      heading: "Where things land",
      language: "js",
      code: `function process() {
  const n = 42;               // slot in process()'s stack frame
  const user = { name: "Ada" }; // reference on the stack →
                              //   object allocated on the HEAP
  const copy = user;          // second reference, same heap object
  copy.name = "Grace";        // visible through user too

  return user;                // frame pops: n and the references
}                             // vanish — the heap object survives,
                              // because the caller now holds a ref`,
      caption: "stack-vs-heap.js",
    },
    {
      kind: "text",
      heading: "Reachability: the only rule the GC knows",
      body: [
        "JavaScript has no `free()`. Instead, a **garbage collector** periodically answers one question: *starting from the roots — globals, the current call stack, active closures — what can be reached by following references?* Everything reachable is kept. Everything else is garbage, reclaimed automatically. Notice what's *not* in that rule: scope, age, size, or your intentions. An object 'going out of scope' frees nothing if a cache, a listener, or a closure still points to it.",
        "The classic algorithm is **mark and sweep**: pause, mark everything reachable by traversing the reference graph from the roots, then sweep the unmarked corpses back into free memory. You can watch exactly this happen, arrow by arrow, in the JavaScript Engine exhibit's garbage-collection scenario.",
        "Modern engines refine it with the **generational hypothesis**: most objects die young. V8 splits the heap into a small *nursery* (new space) collected constantly by the **Scavenger** — a copying collector whose cost is proportional to *survivors*, making short-lived garbage nearly free — and an *old space* for objects that survive twice and get promoted. Old space gets the heavyweight treatment: concurrent marking on background threads, then a short pause to finish, sweep, and compact. Two consequences worth remembering: temporary objects are cheaper than folklore suggests, and *long-lived* objects are exactly the ones whose leaks hurt.",
      ],
    },
    {
      kind: "demo",
      heading: "Interactive: a leak vs a healthy sawtooth",
      component: LeakSimulatorDemo,
      caption:
        "Simulated heap. Healthy apps show a sawtooth: garbage accumulates, GC knocks it down. A leak adds a floor that only rises — GC can't free what you can still reach.",
    },
    {
      kind: "text",
      heading: "The four classic leaks",
      body: [
        "**1. Detached DOM nodes.** You remove an element from the document, but a variable, array, or event-handler closure still references it. The node — and its *entire subtree*, since children point to parents and vice versa — stays on the heap. One retained `<tr>` can pin a thousand descendants. This is the most common serious web leak, and the hands-on experiment below builds a real one.",
        "**2. Forgotten timers and listeners.** `setInterval(fn, 1000)` keeps `fn` alive until you call `clearInterval` — and `fn` keeps its whole captured environment alive. Same for event listeners on long-lived targets like `window`: subscribe in a component, forget to unsubscribe on teardown, and every dead component lives on inside the listener list.",
        "**3. Closures over large data.** A closure retains its captured environment; capture one field of a 50 MB response and — depending on what else in the environment is shared — you may retain far more than that field. The fix is surgical: copy out the small piece you need (`const id = payload.id`) and let the big object go.",
        "**4. Ever-growing Maps and caches.** A `Map` used as a cache holds strong references to both keys and values, forever, unless you evict. Keying a cache by request URL on a long-lived page is a slow-motion leak with perfectly innocent-looking code. Caches need an eviction policy — LRU, TTL, or weak references.",
      ],
    },
    {
      kind: "code",
      heading: "Leak patterns, side by side",
      language: "js",
      code: `// 1. Detached DOM
const rows = [];
row.remove();               // gone from the page…
rows.push(row);             // …retained on the heap

// 2. Forgotten timer (and its closure!)
const id = setInterval(() => update(bigModel), 1000);
// component unmounts, nobody calls clearInterval(id)

// 3. Closure over large data
const payload = await res.json();      // 50 MB
button.onclick = () => send(payload.id); // retains payload

// 4. Unbounded cache
const cache = new Map();
cache.set(req.url, response);          // strong refs, no eviction`,
      caption: "leaks.js — four innocent lines, four leaks",
    },
    {
      kind: "text",
      heading: "Weak references: opting out of retention",
      body: [
        "Sometimes you want to *associate* data with an object without *keeping it alive*. That's what **WeakMap** is for: its keys are held weakly, so when the key object becomes otherwise unreachable, the entry evaporates with it. Metadata for DOM nodes is the canonical use: `weakmap.set(element, data)` never prevents the element's collection. The trade-offs that make this safe: keys must be objects, and a WeakMap is deliberately not iterable — you can't enumerate what the GC might be about to remove.",
        "**WeakRef** goes further: `ref.deref()` returns the object *if it's still alive*, or `undefined` after collection — useful for caches that are happy to recompute. **FinalizationRegistry** lets you register a callback for after an object is collected. Both come with a spec-level warning: collection timing is not observable in any guaranteed way, varies between engines and runs, and code whose *correctness* depends on when GC happens is broken by definition. Reach for WeakMap first; the other two are last resorts.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: build a real detached-DOM leak",
      component: DetachedDomExperiment,
      caption:
        "Real document.createElement nodes, really detached, really retained in an array. Measure the damage, then release and watch reachability do its job.",
    },
    {
      kind: "text",
      heading: "Hunting leaks with DevTools",
      body: [
        "Theory ends where the **Memory panel** begins. A **heap snapshot** captures every live object, its size, and — crucially — its **retainers**: the chain of references keeping it alive, traced back toward a root. That chain is the answer to every leak: it names the array, closure, or listener you forgot about. For detached nodes specifically, type `Detached` into the snapshot's filter box to list every DOM node that's off the document but still retained.",
        "The workflow that finds leaks fastest is the **three-snapshot technique**: snapshot, perform the suspect action (open and close a dialog, navigate a route) a few times, snapshot again, and use the *'Objects allocated between snapshot 1 and 2'* comparison view. Steady growth of the same constructor across repetitions is your leak; click an instance and read its retainer chain. Two rules for trustworthy numbers: measure in an Incognito window (extensions allocate!), and click the collect-garbage 🗑 button before each snapshot so you're comparing live objects, not pending garbage. `shallow size` is the object itself; `retained size` is everything that would be freed if it died — sort by retained size to find what's *worth* fixing.",
      ],
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt: "What makes a heap object eligible for garbage collection?",
          options: [
            "The variable that created it goes out of scope",
            "No chain of references from any GC root can reach it",
            "It hasn't been accessed for a long time",
            "Its reference count drops to zero",
          ],
          answer: 1,
          explanation:
            "Reachability is the only criterion. Scope exit merely removes one reference — others (caches, closures, listeners) may keep the object reachable. Access recency is irrelevant, and modern JS engines use tracing collectors, not reference counting — which is also why reference cycles don't leak in JS.",
        },
        {
          prompt:
            "You call element.remove() but an array still holds the element. What's true?",
          options: [
            "The element is collected; remove() frees DOM memory immediately",
            "The element leaks, but its child nodes are collected",
            "The element and its entire subtree stay on the heap — a detached DOM leak",
            "The browser converts it to a WeakRef automatically",
          ],
          answer: 2,
          explanation:
            "remove() only detaches the node from the document tree — it says nothing about memory. The array's reference keeps the node reachable, and since DOM nodes reference their children (and children their parents), the whole subtree is retained with it. Nothing about weak references happens automatically.",
        },
        {
          prompt: "Why is a WeakMap the right home for per-DOM-node metadata?",
          options: [
            "WeakMap lookups are faster than Map lookups",
            "Its entries don't keep their key objects alive, so removed nodes can still be collected",
            "It automatically removes entries after a timeout",
            "It stores its values off the heap",
          ],
          answer: 1,
          explanation:
            "WeakMap keys are weakly held: when the node becomes unreachable apart from the WeakMap, the entry is discarded and the node can be collected. A regular Map would pin every node forever — a leak. There's no timeout involved, no off-heap storage, and performance isn't the point.",
        },
        {
          prompt:
            "In a heap snapshot, what does an object's *retainer chain* tell you?",
          options: [
            "How many bytes the object occupies on the heap",
            "Which objects it references (its children in the graph)",
            "The path of references from a GC root that keeps it alive — i.e. why it can't be collected",
            "How many times the object survived a scavenge",
          ],
          answer: 2,
          explanation:
            "Retainers point *toward the roots*: they answer 'who is keeping this alive?', which is precisely the question a leak hunt needs. Sizes are shown separately (shallow vs retained), outgoing references are the opposite direction, and GC survival counts aren't exposed in snapshots.",
        },
      ],
    },
  ],
};
