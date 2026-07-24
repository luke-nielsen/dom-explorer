import { useState } from "react";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ------------------------------------------------------------------ */
/* Demo 1 — hidden class transitions                                   */
/* ------------------------------------------------------------------ */

const SHAPE_PROPS = ["x", "y", "z"] as const;

function shapeName(props: string[]): string {
  return props.length === 0 ? "C0 {}" : `C{${props.join(",")}}`;
}

function ShapeChain({
  props,
  other,
  title,
}: {
  props: string[];
  other: string[];
  title: string;
}) {
  const nodes = [[] as string[], ...props.map((_, i) => props.slice(0, i + 1))];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-14 shrink-0 font-mono text-xs text-muted">{title}</span>
      {nodes.map((node, i) => {
        const shared =
          i === 0 ||
          (other.length >= node.length &&
            node.every((p, j) => other[j] === p));
        return (
          <span key={i} className="flex items-center gap-1.5">
            {i > 0 && (
              <span className="font-mono text-[10px] text-muted">
                +{node[node.length - 1]} →
              </span>
            )}
            <span
              className="rounded-md border px-2 py-1 font-mono text-[11px] transition-all duration-300"
              style={{
                borderColor: shared ? "var(--accent)" : "rgba(248,113,113,0.8)",
                background: shared
                  ? "color-mix(in srgb, var(--accent) 12%, transparent)"
                  : "rgba(248,113,113,0.12)",
                color: shared ? "var(--accent)" : "#f87171",
              }}
            >
              {shapeName(node)}
            </span>
          </span>
        );
      })}
    </div>
  );
}

function HiddenClassDemo() {
  const [a, setA] = useState<string[]>([]);
  const [b, setB] = useState<string[]>([]);

  const same = a.length === b.length && a.every((p, i) => b[i] === p);
  const done = a.length > 0 || b.length > 0;

  const addBtn = (obj: string[], set: (v: string[]) => void, label: string) => (
    <div className="flex items-center gap-1.5">
      <span className="w-14 font-mono text-xs text-muted">{label}</span>
      {SHAPE_PROPS.map((p) => (
        <button
          key={p}
          disabled={obj.includes(p)}
          onClick={() => set([...obj, p])}
          className="rounded-lg border border-line px-2.5 py-1 font-mono text-xs transition hover:bg-white/5 disabled:opacity-30"
        >
          .{p} = 1
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        Add properties to two empty objects in any order. Each addition moves the object to a
        new hidden class; identical orders share the whole chain, different orders diverge.
      </p>
      <div className="space-y-2">
        {addBtn(a, setA, "obj A")}
        {addBtn(b, setB, "obj B")}
      </div>
      <div className="space-y-2.5 rounded-lg border border-line bg-black/30 p-3">
        <ShapeChain props={a} other={b} title="obj A" />
        <ShapeChain props={b} other={a} title="obj B" />
      </div>
      <div className="flex items-center justify-between">
        <div className="text-sm">
          {done ? (
            same ? (
              <span style={{ color: "var(--accent)" }}>
                ✓ Same hidden class — a property access site seeing both objects stays{" "}
                <strong>monomorphic</strong>.
              </span>
            ) : (
              <span className="text-red-400">
                ✗ Different hidden classes — any code touching both objects goes{" "}
                <strong>polymorphic</strong> and slows down.
              </span>
            )
          ) : (
            <span className="text-muted">Both objects start at the empty shape C0.</span>
          )}
        </div>
        <button
          onClick={() => {
            setA([]);
            setB([]);
          }}
          className="rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5"
        >
          Reset
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 2 — monomorphic vs megamorphic micro-benchmark                 */
/* ------------------------------------------------------------------ */

interface BenchResult {
  mono: number;
  mega: number;
  checksum: number;
}

type ShapeyObj = Record<string, number>;

function runIcBenchmark(): BenchResult {
  const N = 120_000;
  const ROUNDS = 8;

  // One shape: every object built identically.
  const monoArr: ShapeyObj[] = [];
  for (let i = 0; i < N; i++) monoArr.push({ a: 1, b: 2, value: i });

  // Eight shapes: same properties, different orders / extras, so `value`
  // lives at a different slot in each hidden class.
  const makers: Array<(i: number) => ShapeyObj> = [
    (i) => ({ value: i, a: 1 }),
    (i) => ({ a: 1, value: i }),
    (i) => ({ a: 1, b: 2, value: i }),
    (i) => ({ b: 2, a: 1, value: i }),
    (i) => ({ a: 1, b: 2, c: 3, value: i }),
    (i) => ({ c: 3, value: i, a: 1 }),
    (i) => ({ d: 4, c: 3, b: 2, value: i }),
    (i) => ({ value: i, d: 4, e: 5, f: 6 }),
  ];
  const megaArr: ShapeyObj[] = [];
  for (let i = 0; i < N; i++) megaArr.push(makers[i % makers.length](i));

  const bench = (arr: ShapeyObj[]): { ms: number; sum: number } => {
    let sum = 0;
    // warm-up so the access site gets compiled with its IC state
    for (let i = 0; i < arr.length; i++) sum += arr[i].value;
    const t0 = performance.now();
    for (let r = 0; r < ROUNDS; r++) {
      for (let i = 0; i < arr.length; i++) sum += arr[i].value;
    }
    return { ms: performance.now() - t0, sum };
  };

  // Interleave runs and keep the best of 3 to reduce noise.
  let mono = Infinity;
  let mega = Infinity;
  let checksum = 0;
  for (let round = 0; round < 3; round++) {
    const m1 = bench(monoArr);
    const m2 = bench(megaArr);
    mono = Math.min(mono, m1.ms);
    mega = Math.min(mega, m2.ms);
    checksum = (m1.sum + m2.sum) % 997;
  }
  return { mono, mega, checksum };
}

function IcBenchmarkDemo() {
  const [result, setResult] = useState<BenchResult | null>(null);
  const [running, setRunning] = useState(false);

  const run = () => {
    setRunning(true);
    setResult(null);
    // Yield one task so the button state can paint before we block.
    setTimeout(() => {
      setResult(runIcBenchmark());
      setRunning(false);
    }, 50);
  };

  const max = result ? Math.max(result.mono, result.mega, 0.01) : 1;
  const bar = (label: string, ms: number, hot: boolean) => (
    <div className="flex items-center gap-2">
      <span className="w-40 shrink-0 font-mono text-xs text-muted">{label}</span>
      <div className="h-5 flex-1 overflow-hidden rounded bg-white/5">
        <div
          className="flex h-full items-center rounded px-2 font-mono text-[10px] text-black transition-all duration-500"
          style={{
            width: `${Math.max(6, (ms / max) * 100)}%`,
            background: hot ? "#f87171" : "var(--accent)",
          }}
        >
          {ms.toFixed(1)} ms
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        Both arrays hold 120,000 objects and the loop reads <code>obj.value</code> the same
        number of times. The only difference: one array uses a single object shape, the
        other cycles through eight. Same algorithm, same data size — watch the inline cache
        pay the price. (~1M reads per measurement; runs on your machine, results vary by
        engine.)
      </p>
      <button
        onClick={run}
        disabled={running}
        className="rounded-lg px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
        style={{ background: "var(--accent)" }}
      >
        {running ? "Crunching…" : result ? "Run again" : "Run benchmark"}
      </button>
      {result && (
        <div className="space-y-2">
          {bar("monomorphic (1 shape)", result.mono, false)}
          {bar("megamorphic (8 shapes)", result.mega, true)}
          <p className="text-xs text-muted">
            Megamorphic was{" "}
            <strong style={{ color: "var(--accent)" }}>
              {(result.mega / Math.max(result.mono, 0.01)).toFixed(1)}×
            </strong>{" "}
            slower here. (checksum {result.checksum} — printed so the engine can&apos;t
            dead-code-eliminate the loop.)
          </p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The lesson                                                          */
/* ------------------------------------------------------------------ */

export const lesson: Lesson = {
  ...lessonMeta("js-engine"),
  relatedModules: ["javascript", "event-loop"],
  sections: [
    {
      kind: "text",
      heading: "Your code never runs",
      body: [
        "Here's a fun secret to open with: the JavaScript you write is *never executed*. Not directly. By the time your function does anything, it has been tokenized, parsed into an abstract syntax tree, compiled to bytecode, profiled while running, possibly compiled again — twice — into optimized machine code, and possibly *thrown away* when the engine's assumptions broke. The text you typed is just the recipe.",
        "This lesson walks that whole journey inside **V8**, the engine in Chrome, Edge and Node.js. SpiderMonkey (Firefox) and JavaScriptCore (Safari) differ in names and tier counts, but the architecture — interpreter, feedback, optimizing JIT, deoptimization — is the same everywhere, because everyone converged on the same answer to one hard question: how do you make a dynamically-typed language fast?",
      ],
    },
    {
      kind: "text",
      heading: "Parsing: lazy by design",
      body: [
        "First, the parser turns characters into an **AST** — a tree of nodes like `FunctionDeclaration` and `BinaryExpression`. Parsing is expensive enough that V8 refuses to do it eagerly: most functions get only a quick *pre-parse* that finds their boundaries and captures scope information, and the full parse happens on first call. Ship a megabyte of JavaScript where 60% of functions never run (typical for real sites) and lazy parsing saves real startup milliseconds.",
        "One subtle output of parsing matters for the rest of this lesson: the parser decides, statically, **which variables are captured by inner functions**. Captured variables will live in heap-allocated environment records; everything else stays in cheap stack slots. Closures are a *parse-time* decision executed at runtime.",
      ],
    },
    {
      kind: "text",
      heading: "Ignition: bytecode first",
      body: [
        "The AST is compiled to bytecode by **Ignition**, V8's interpreter. Bytecode is a compact instruction set for a register machine — typically 50–25× smaller than optimized machine code, and available almost instantly. Ignition starts executing right away, which is why V8 doesn't need to JIT-compile anything to start running your page.",
        "While interpreting, Ignition does its second job, and it's the important one: it **collects feedback**. Every property access and every call site gets a *feedback slot* recording what it actually saw — which object shapes, which functions, which types. This feedback is the raw material every optimizing tier is built on.",
      ],
    },
    {
      kind: "code",
      heading: "What bytecode looks like",
      language: "js",
      code: `function add(a, b) {
  return a.x + b.x;
}

// V8's Ignition bytecode (simplified — see node --print-bytecode):
//
//  LdaNamedProperty a0, [0], [4]   ; load a.x  (feedback slot 4)
//  Star r0                         ; stash it in register r0
//  LdaNamedProperty a1, [0], [6]   ; load b.x  (feedback slot 6)
//  Add r0, [8]                     ; add, recording type feedback
//  Return`,
      caption: "add.js — each [n] is a feedback slot remembering what this site has seen",
    },
    {
      kind: "text",
      heading: "The tier ladder: Sparkplug, Maglev, TurboFan",
      body: [
        "Run a function enough times and V8 starts promoting it up a ladder of compilers, each slower to compile but producing faster code. **Sparkplug** converts bytecode 1:1 into machine code with no optimization at all — it just eliminates interpreter dispatch overhead, compiling in a single linear pass. **Maglev** is the mid-tier: it uses the feedback to build a simple graph and generates decent optimized code in a fraction of TurboFan's time. **TurboFan** is the final tier: full speculative optimization — inlining, escape analysis, redundancy elimination — producing code competitive with statically-typed languages.",
        "The key word is *speculative*. TurboFan compiles `a.x + b.x` into 'load offset 8 from each object and run integer add' **only because feedback says** every `a` and `b` so far had the same shape with `x` stored as a small integer. It plants a cheap check guarding each assumption. If a check ever fails — someone passes `{x: \"hello\"}` — the optimized code **deoptimizes**: execution bails out mid-function back to bytecode, the fancy code may be thrown away, and the ladder climb starts over with richer feedback.",
        "This is why performance advice for JS boils down to: *be predictable*. Stable types and stable shapes keep speculation valid; chaos forces the engine back to the slow path.",
      ],
    },
    {
      kind: "text",
      heading: "Hidden classes: structs in disguise",
      body: [
        "A JS object is spec'd as a dictionary — any keys, added anytime. Dictionaries are slow: a naive `obj.x` would hash `\"x\"` and probe a table, per access. So every engine plays the same trick: behind each object it maintains a **hidden class** (V8 says *map*, others say *shape*) describing exactly which properties the object has and at which fixed offsets. Objects built the same way share one hidden class, and `obj.x` becomes 'load the word at offset 16' — a struct access, basically.",
        "Hidden classes form a **transition tree**. Start from the empty shape; adding `x` transitions to shape `{x}`; adding `y` transitions to `{x, y}`. Two objects that add the same properties **in the same order** walk the same path and end at the same shape. Add them in *different* orders and they end at different shapes — same data, different hidden classes, and code touching both pays for it. Try it below.",
      ],
    },
    {
      kind: "demo",
      heading: "Interactive: watch shapes diverge",
      component: HiddenClassDemo,
      caption:
        "The transition tree is real — V8 keeps exactly this structure. Deleting properties or adding many one-off keys can demote an object to slow 'dictionary mode'.",
    },
    {
      kind: "text",
      heading: "Inline caches: remembering what a site saw",
      body: [
        "Hidden classes make fast access *possible*; **inline caches (ICs)** make it *actual*. Every property-access site in your code caches the hidden classes it has seen and the corresponding offset. A site that has only ever seen **one** shape is *monomorphic*: its check is 'is the map the one I expect? then load offset 16' — a compare and a load. Two to four shapes make it *polymorphic* (a short if-else chain of maps). More than four and the site goes **megamorphic**: V8 gives up on caching inline and falls back to a global hash-table lookup on every access.",
        "The same machinery guards call sites, `instanceof`, and arithmetic. And it compounds: TurboFan will happily inline a monomorphic call, but a megamorphic site is an optimization wall. One line of code, three performance regimes — the demo below measures the gap on your machine.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: the cost of megamorphism",
      component: IcBenchmarkDemo,
      caption:
        "A real micro-benchmark using performance.now(). Typical results show megamorphic access 2–8× slower — same loop, same reads, different shape diversity.",
    },
    {
      kind: "text",
      heading: "Scopes and closures, from the engine's seat",
      body: [
        "Recap from the JavaScript Engine exhibit, now with engine vocabulary. Each function call pushes an **execution context** whose locals live in stack slots — free to allocate, freed by popping. But any variable the parser marked as *captured* lives instead in a heap-allocated **Context object**, and every closure created inside that call keeps a pointer to it via its internal `[[Environment]]` slot.",
        "So a closure is nothing exotic: **a heap function object holding a pointer to a heap environment**. The frame that created it can pop; the environment survives as long as any closure can reach it. Variable lookup walks the chain of environments outward — a walk the optimizing tiers usually compile away into direct slot accesses. The gotcha to carry with you: a closure keeps its *whole* captured environment alive, so an innocent event handler can pin megabytes if it closed over a large object it never uses. That story continues in the Memory lesson.",
      ],
    },
    {
      kind: "text",
      heading: "The engine is a guest in the browser's house",
      body: [
        "One boundary to keep crisp: V8 knows nothing about `setTimeout`, the DOM, `fetch`, or events. It executes JavaScript on one thread and calls it a day. The **event loop**, the task and microtask queues, and rendering all belong to the *embedder* — the browser (or Node). The browser hands V8 a callback, V8 runs it to completion on the call stack, control returns to the loop, which decides what runs next: another task, the microtask drain, or a frame.",
        "That hand-off is exactly where this lesson ends and the Event Loop exhibit begins: the engine makes each individual function fast; the loop decides *when* every function runs. You need both models to reason about a real page.",
      ],
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt:
            "Why is a monomorphic property access faster than a megamorphic one?",
          options: [
            "Monomorphic objects are stored on the stack instead of the heap",
            "The inline cache has seen one shape, so the access is a single map check plus a load from a known offset",
            "The garbage collector prioritizes monomorphic objects",
            "Monomorphic access skips the prototype chain entirely",
          ],
          answer: 1,
          explanation:
            "An IC that has seen exactly one hidden class compiles to: compare the object's map to the cached one, then load from a fixed offset. Megamorphic sites (>4 shapes) abandon inline caching and do a hash-table lookup on every access. Storage location and GC are unrelated, and prototype lookups are cached by the same mechanism, not skipped.",
        },
        {
          prompt:
            "TurboFan compiled a hot function assuming `x` is always a small integer. A string arrives. What happens?",
          options: [
            "A TypeError is thrown, since optimized code locks in types",
            "The string is silently coerced to a number by the optimized code",
            "A guard check fails and execution deoptimizes back to bytecode, discarding the assumption",
            "The call is queued as a task until the engine recompiles",
          ],
          answer: 2,
          explanation:
            "Speculative optimization always plants cheap guard checks. When one fails, execution bails out mid-function to the equivalent point in Ignition bytecode — semantics stay perfectly correct, only speed is lost. No error is thrown and nothing waits in a queue; deopt is invisible except in profiles.",
        },
        {
          prompt:
            "const p = {x: 1, y: 2}; const q = {y: 2, x: 1}; — what does V8 think of p and q?",
          options: [
            "Same hidden class, since they have identical properties and values",
            "Different hidden classes, because properties were added in a different order",
            "Same hidden class, but only after the GC canonicalizes them",
            "Neither gets a hidden class — object literals use dictionary mode",
          ],
          answer: 1,
          explanation:
            "Hidden classes record the *path* of property additions, not the final set. p walks empty→{x}→{x,y}; q walks empty→{y}→{y,x} — different transition paths, different shapes. Code that handles both becomes polymorphic. GC never merges shapes, and literals absolutely get hidden classes.",
        },
        {
          prompt:
            "Inside makeHandler(), the inner function uses variable `a` but not `b`. Where do a and b live during a call to makeHandler?",
          options: [
            "Both on the stack — all locals live in the frame",
            "Both on the heap — closures capture the entire frame",
            "`a` in a heap-allocated context (it's captured); `b` in a stack slot that vanishes when the frame pops",
            "It depends on which tier compiled the function",
          ],
          answer: 2,
          explanation:
            "The parser statically determines the captured set. Only captured variables are placed in the heap Context object the closure will point to; uncaptured locals stay in stack slots and die with the frame. (Caveat from the lesson: capturing *any* variable keeps that whole context alive, which is how closures cause leaks.) Tiering changes generated code, not this allocation decision.",
        },
      ],
    },
  ],
};
