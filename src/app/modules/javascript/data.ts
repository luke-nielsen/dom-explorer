import type { SimStep, SourceSample } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* State model — every step carries a full snapshot so the timeline    */
/* is a pure function of the step index (rewind just re-renders).      */
/* ------------------------------------------------------------------ */

export interface Binding {
  name: string;
  /** Display value for primitives ("0", "⟨TDZ⟩"…). Ignored when `ref` set. */
  value: string;
  /** Heap object id this binding points at (drawn as a reference arrow). */
  ref?: string;
}

export interface Frame {
  id: string;
  fn: string;
  note?: string;
  vars: Binding[];
  /** Value being returned, shown as a badge while the frame unwinds. */
  returning?: string;
}

export type HeapKind = "function" | "object" | "array" | "environment";

export interface HeapObj {
  id: string;
  label: string;
  kind: HeapKind;
  props: Binding[];
  /** Directly referenced from the root set (mark phase visual). */
  rootRef?: boolean;
  /** Reached during the mark phase. */
  marked?: boolean;
  /** Proven unreachable — about to be swept. */
  doomed?: boolean;
}

export interface ChainLink {
  id: string;
  label: string;
  vars: string[];
  /** Scope-walk visuals while resolving `lookup`. */
  visited?: boolean;
  hit?: boolean;
}

export interface JsState {
  line: number | null;
  frames: Frame[]; // bottom of stack first
  heap: HeapObj[];
  chain: ChainLink[];
  /** Variable name currently being resolved along the chain. */
  lookup: string | null;
  consoleOut: string[];
  gcPhase: "idle" | "mark" | "sweep";
}

export type JsStep = SimStep & { state: JsState };

export interface JsScenario {
  id: string;
  label: string;
  source: SourceSample;
  steps: JsStep[];
}

/* ------------------------------------------------------------------ */
/* Builder helpers                                                     */
/* ------------------------------------------------------------------ */

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function inspectOf(s: JsState): unknown {
  return {
    callStack: s.frames
      .map((f) => ({
        function: f.fn,
        environment: Object.fromEntries(
          f.vars.map((v) => [v.name, v.ref ? `→ heap:${v.ref}` : v.value]),
        ),
        ...(f.returning !== undefined ? { returning: f.returning } : {}),
      }))
      .reverse(), // top of stack first, like DevTools
    heap: Object.fromEntries(
      s.heap.map((o) => [
        o.id,
        {
          kind: o.kind,
          label: o.label,
          ...(o.props.length
            ? {
                props: Object.fromEntries(
                  o.props.map((p) => [p.name, p.ref ? `→ heap:${p.ref}` : p.value]),
                ),
              }
            : {}),
          ...(s.gcPhase !== "idle"
            ? { gc: o.doomed ? "unreachable" : o.marked ? "marked" : "unmarked" }
            : {}),
        },
      ]),
    ),
    scopeChain: s.chain.map((c) => `${c.label} [${c.vars.join(", ")}]`),
    console: s.consoleOut,
    ...(s.gcPhase !== "idle" ? { gcPhase: s.gcPhase } : {}),
  };
}

class Sim {
  state: JsState = {
    line: null,
    frames: [],
    heap: [],
    chain: [],
    lookup: null,
    consoleOut: [],
    gcPhase: "idle",
  };
  steps: JsStep[] = [];

  snap(id: string, title: string, narration: string, highlight?: string[]) {
    this.steps.push({
      id,
      title,
      narration,
      highlight,
      inspect: inspectOf(this.state),
      state: clone(this.state),
    });
  }

  frame(id: string): Frame {
    const f = this.state.frames.find((fr) => fr.id === id);
    if (!f) throw new Error(`no frame ${id}`);
    return f;
  }

  obj(id: string): HeapObj {
    const o = this.state.heap.find((h) => h.id === id);
    if (!o) throw new Error(`no heap obj ${id}`);
    return o;
  }
}

/* ------------------------------------------------------------------ */
/* Scenario 1 — Closures                                               */
/* ------------------------------------------------------------------ */

const CLOSURES_CODE = `function makeCounter() {
  let count = 0;
  function increment() {
    count += 1;
    return count;
  }
  return increment;
}

const counter = makeCounter();
console.log(counter());
console.log(counter());`;

function buildClosures(): JsStep[] {
  const sim = new Sim();
  const s = sim.state;

  const GLOBAL_CHAIN: ChainLink = {
    id: "g",
    label: "Global scope",
    vars: ["makeCounter", "counter"],
  };

  // 1 — creation phase
  s.line = 1;
  s.frames.push({
    id: "global",
    fn: "(global)",
    note: "global execution context",
    vars: [
      { name: "makeCounter", value: "", ref: "fnMake" },
      { name: "counter", value: "⟨TDZ⟩" },
    ],
  });
  s.heap.push({
    id: "fnMake",
    label: "ƒ makeCounter",
    kind: "function",
    props: [
      { name: "[[Code]]", value: "lines 1–8" },
      { name: "[[Environment]]", value: "global" },
    ],
  });
  s.chain = [clone(GLOBAL_CHAIN)];
  sim.snap(
    "c-create",
    "Global context is born",
    "Before a single line runs, the engine sets up the global execution context — the bottom frame of the call stack. During this creation phase, the `makeCounter` declaration is hoisted and bound to a function object, while `counter` is registered but locked in the temporal dead zone until line 10 assigns it.",
    ["global", "fnMake"],
  );

  // 2 — functions are heap objects
  sim.snap(
    "c-fnobj",
    "Functions live on the heap",
    "Notice `makeCounter` isn't stored 'in' the stack — the stack binding is just a reference. The function itself is an object on the heap, carrying its compiled code plus an internal [[Environment]] slot remembering where it was defined. That slot is the seed of every closure.",
    ["fnMake"],
  );

  // 3 — call makeCounter
  s.line = 10;
  s.frames.push({
    id: "f-make",
    fn: "makeCounter()",
    vars: [
      { name: "count", value: "⟨uninitialized⟩" },
      { name: "increment", value: "⟨uninitialized⟩" },
    ],
  });
  s.chain = [
    { id: "mc", label: "makeCounter() locals", vars: ["count", "increment"] },
    clone(GLOBAL_CHAIN),
  ];
  sim.snap(
    "c-call",
    "Calling makeCounter()",
    "Line 10 invokes `makeCounter()`, so the engine pushes a fresh execution context onto the call stack. Its environment record gets slots for `count` and `increment` up front — that's hoisting again — but `count` stays uninitialized until its `let` line executes.",
    ["f-make"],
  );

  // 4 — count = 0
  s.line = 2;
  sim.frame("f-make").vars[0] = { name: "count", value: "0" };
  sim.snap(
    "c-count",
    "count = 0",
    "Line 2 initializes `count` to 0 inside makeCounter's environment record. Right now this is a perfectly ordinary local variable — nothing hints yet that it will outlive the function call that created it.",
    ["f-make"],
  );

  // 5 — environment record promoted to heap
  s.line = 3;
  s.heap.push({
    id: "envMake",
    label: "Environment: makeCounter",
    kind: "environment",
    props: [{ name: "count", value: "0" }],
  });
  sim.frame("f-make").vars[0] = { name: "count", value: "", ref: "envMake" };
  sim.snap(
    "c-envheap",
    "The environment moves to the heap",
    "The parser already knows the inner function will capture `count`, so the engine allocates makeCounter's environment record on the heap instead of keeping it purely in the frame. Simplified a little: V8 calls this a Context object, and only *captured* variables get promoted — uncaptured locals stay in cheap stack slots.",
    ["envMake"],
  );

  // 6 — closure created
  s.heap.push({
    id: "fnInc",
    label: "ƒ increment",
    kind: "function",
    props: [
      { name: "[[Code]]", value: "lines 3–6" },
      { name: "[[Environment]]", value: "", ref: "envMake" },
    ],
  });
  sim.frame("f-make").vars[1] = { name: "increment", value: "", ref: "fnInc" };
  sim.snap(
    "c-closure",
    "A closure is created",
    "Line 3 evaluates the inner function declaration: a new function object `increment` appears on the heap, and its [[Environment]] slot points straight at makeCounter's heap environment. A closure is exactly this pair — code plus a reference to the environment where it was born.",
    ["fnInc", "envMake"],
  );

  // 7 — return increment
  s.line = 7;
  sim.frame("f-make").returning = "ƒ increment";
  sim.snap(
    "c-return",
    "return increment",
    "Line 7 returns the inner function — not a copy, the actual heap object, [[Environment]] pointer and all. makeCounter's frame is now done; watch closely what survives when it pops.",
    ["f-make", "fnInc"],
  );

  // 8 — frame pops, environment survives
  s.line = 10;
  s.frames = s.frames.filter((f) => f.id !== "f-make");
  s.chain = [clone(GLOBAL_CHAIN)];
  sim.snap(
    "c-pop",
    "The frame dies, the environment doesn't",
    "makeCounter's stack frame is gone — but its environment record is alive and well on the heap, kept reachable by `increment`'s [[Environment]] pointer. This is the moment people mean when they say closures 'capture' variables: the stack forgot, the heap remembered.",
    ["envMake", "fnInc"],
  );

  // 9 — counter assigned
  sim.frame("global").vars[1] = { name: "counter", value: "", ref: "fnInc" };
  sim.snap(
    "c-assign",
    "counter = the closure",
    "Back on line 10, the returned function is bound to the global `counter`. Follow the arrows: global → `counter` → ƒ increment → its captured environment. That chain of references is what keeps `count` immortal — for now.",
    ["global", "fnInc"],
  );

  // 10 — first call
  s.line = 11;
  s.frames.push({ id: "f-inc1", fn: "counter()  ⟨ƒ increment⟩", vars: [] });
  s.chain = [
    { id: "inc", label: "increment() locals", vars: [] },
    { id: "env", label: "Closure env (heap)", vars: ["count"] },
    clone(GLOBAL_CHAIN),
  ];
  sim.snap(
    "c-call1",
    "First call: counter()",
    "Line 11 calls the closure. A new frame is pushed for `increment`, and here's the twist: its scope chain doesn't route through the code that *called* it — it routes through the environment where it was *defined*. Lexical scoping means the chain is fixed at creation time.",
    ["f-inc1"],
  );

  // 11 — scope walk
  s.line = 4;
  s.lookup = "count";
  s.chain[0].visited = true;
  s.chain[1].visited = true;
  s.chain[1].hit = true;
  sim.snap(
    "c-lookup",
    "Resolving `count` up the chain",
    "Line 4 reads `count`. The engine checks increment's own locals — not there — then walks one link outward to the captured environment, and hits it. Watch the scope chain lane: this outward walk is the entire mechanism behind variable lookup in JavaScript.",
    ["envMake"],
  );

  // 12 — increment on heap env
  s.lookup = null;
  s.chain[0].visited = false;
  s.chain[1].visited = false;
  s.chain[1].hit = false;
  sim.obj("envMake").props[0].value = "1";
  sim.snap(
    "c-incr",
    "count += 1 mutates the heap",
    "`count` becomes 1 — and the write lands in the *heap* environment record, not in the frame. Any other closure sharing this environment would see the change instantly, because they all point at the same object.",
    ["envMake"],
  );

  // 13 — return 1, log
  s.line = 11;
  s.frames = s.frames.filter((f) => f.id !== "f-inc1");
  s.chain = [clone(GLOBAL_CHAIN)];
  s.consoleOut.push("1");
  sim.snap(
    "c-ret1",
    "Returns 1 → console",
    "increment returns 1, its frame pops, and `console.log` prints it. One call down. The environment on the heap still holds count = 1, patiently waiting for the next call.",
    [],
  );

  // 14 — second call
  s.line = 12;
  s.frames.push({ id: "f-inc2", fn: "counter()  ⟨ƒ increment⟩", vars: [] });
  s.chain = [
    { id: "inc", label: "increment() locals", vars: [] },
    { id: "env", label: "Closure env (heap)", vars: ["count"] },
    clone(GLOBAL_CHAIN),
  ];
  sim.snap(
    "c-call2",
    "Second call: same closure",
    "Line 12 calls `counter()` again. A brand-new frame is pushed — frames are always fresh — but its scope chain leads to the *same* heap environment as before. State persists in the environment, not in the frame.",
    ["f-inc2", "envMake"],
  );

  // 15 — increments to 2
  s.line = 4;
  sim.obj("envMake").props[0].value = "2";
  sim.snap(
    "c-incr2",
    "count += 1 → 2",
    "Same lookup, same environment, so `count` goes from 1 to 2. This is why a counter closure keeps counting: every invocation reads and writes one shared, heap-resident record.",
    ["envMake"],
  );

  // 16 — return 2
  s.line = 12;
  s.frames = s.frames.filter((f) => f.id !== "f-inc2");
  s.chain = [clone(GLOBAL_CHAIN)];
  s.consoleOut.push("2");
  sim.snap(
    "c-ret2",
    "Returns 2 → console",
    "The second call returns 2 and the console confirms it. Two calls, two frames, one environment. If we ever dropped every reference to `counter`, the closure *and* its environment would become garbage — which is exactly the story of the next scenario.",
    [],
  );

  // 17 — wrap
  s.line = null;
  sim.snap(
    "c-wrap",
    "Closure = function + environment",
    "The full picture: a closure is a heap function object holding a pointer to a heap environment record. Frames come and go on the stack; environments live exactly as long as something can still reach them. That one rule explains counters, private state, React hooks — and a whole family of memory leaks.",
    ["fnInc", "envMake"],
  );

  return sim.steps;
}

/* ------------------------------------------------------------------ */
/* Scenario 2 — Garbage collection                                     */
/* ------------------------------------------------------------------ */

const GC_CODE = `const kept = [];

function churn(n) {
  const junk = { id: n, data: "~2 KB" };
  const save = { id: n };
  if (n % 2 === 0) kept.push(save);
}

for (let n = 1; n <= 4; n++) {
  churn(n);
}
// …allocation pressure → GC runs`;

function buildGc(): JsStep[] {
  const sim = new Sim();
  const s = sim.state;

  const GLOBAL_CHAIN: ChainLink = {
    id: "g",
    label: "Global scope",
    vars: ["kept", "churn"],
  };

  const junk = (n: number): HeapObj => ({
    id: `junk${n}`,
    label: `{ } junk #${n}`,
    kind: "object",
    props: [
      { name: "id", value: String(n) },
      { name: "data", value: '"~2 KB"' },
    ],
  });
  const save = (n: number): HeapObj => ({
    id: `save${n}`,
    label: `{ } save #${n}`,
    kind: "object",
    props: [{ name: "id", value: String(n) }],
  });

  // 1 — roots
  s.line = 1;
  s.frames.push({
    id: "global",
    fn: "(global)",
    note: "root set",
    vars: [
      { name: "kept", value: "", ref: "arrKept" },
      { name: "churn", value: "", ref: "fnChurn" },
    ],
  });
  s.heap.push(
    { id: "arrKept", label: "[ ] kept", kind: "array", props: [] },
    {
      id: "fnChurn",
      label: "ƒ churn",
      kind: "function",
      props: [{ name: "[[Code]]", value: "lines 3–7" }],
    },
  );
  s.chain = [clone(GLOBAL_CHAIN)];
  sim.snap(
    "g-roots",
    "Meet the root set",
    "This program will manufacture garbage on purpose. The globals `kept` and `churn` are part of the GC's *root set* — the small collection of always-reachable starting points (globals, the current stack, active closures) from which every liveness decision flows.",
    ["global", "arrKept"],
  );

  // 2 — churn(1)
  s.line = 10;
  s.frames.push({
    id: "f-c1",
    fn: "churn(1)",
    vars: [{ name: "n", value: "1" }],
  });
  s.chain = [{ id: "c", label: "churn() locals", vars: ["n", "junk", "save"] }, clone(GLOBAL_CHAIN)];
  sim.snap(
    "g-call1",
    "churn(1) is called",
    "The loop's first iteration calls `churn(1)` and a frame is pushed. While this frame is live, everything it references is reachable — stack frames are roots too.",
    ["f-c1"],
  );

  // 3 — allocate
  s.line = 5;
  s.heap.push(junk(1), save(1));
  sim.frame("f-c1").vars.push(
    { name: "junk", value: "", ref: "junk1" },
    { name: "save", value: "", ref: "save1" },
  );
  sim.snap(
    "g-alloc1",
    "Two objects allocated",
    "Lines 4–5 allocate `junk` and `save` on the heap — in V8 they'd land in the *nursery* (new space), a small region optimized for objects that die young. Allocation itself is nearly free: just a pointer bump.",
    ["junk1", "save1"],
  );

  // 4 — frame pops, nothing freed
  s.line = 10;
  s.frames = s.frames.filter((f) => f.id !== "f-c1");
  s.chain = [clone(GLOBAL_CHAIN)];
  sim.snap(
    "g-ret1",
    "Frame pops — nothing is freed",
    "n was odd, so nothing was saved; the frame pops and both objects lose their last reference. Here's the key mental model: *popping a frame frees nothing on the heap*. junk #1 and save #1 just sit there as unreachable garbage until a collection actually runs.",
    ["junk1", "save1"],
  );

  // 5 — churn(2), push save2
  s.line = 6;
  s.frames.push({
    id: "f-c2",
    fn: "churn(2)",
    vars: [
      { name: "n", value: "2" },
      { name: "junk", value: "", ref: "junk2" },
      { name: "save", value: "", ref: "save2" },
    ],
  });
  s.heap.push(junk(2), save(2));
  sim.obj("arrKept").props.push({ name: "0", value: "", ref: "save2" });
  s.chain = [{ id: "c", label: "churn() locals", vars: ["n", "junk", "save"] }, clone(GLOBAL_CHAIN)];
  sim.snap(
    "g-call2",
    "churn(2): this one gets kept",
    "Second iteration: two more allocations, but n is even so `kept.push(save)` runs. The array — reachable from a root — now holds a reference to save #2. That single arrow will decide its fate.",
    ["arrKept", "save2"],
  );

  // 6 — pop 2
  s.line = 10;
  s.frames = s.frames.filter((f) => f.id !== "f-c2");
  s.chain = [clone(GLOBAL_CHAIN)];
  sim.snap(
    "g-ret2",
    "save #2 survives the pop",
    "The frame pops again. junk #2 is orphaned like its sibling, but save #2 is still reachable: global → kept → save #2. Reachability, not scope, is the only thing the collector cares about.",
    ["save2", "junk2"],
  );

  // 7 — churn(3)
  s.heap.push(junk(3), save(3));
  sim.snap(
    "g-loop3",
    "churn(3): more garbage",
    "Iteration three plays out the same as the first — allocate two, keep neither, pop. The heap is filling with objects nothing points to. Notice we never told the engine to free anything; JavaScript has no `free()`.",
    ["junk3", "save3"],
  );

  // 8 — churn(4)
  sim.obj("arrKept").props.push({ name: "1", value: "", ref: "save4" });
  s.heap.push(junk(4), save(4));
  sim.snap(
    "g-loop4",
    "churn(4): one more keeper",
    "The final iteration allocates junk #4 and save #4, and pushes save #4 into `kept`. Tally: ten heap objects, but only four are still reachable from the roots. The other six are dead weight the program can never touch again.",
    ["arrKept", "save4"],
  );

  // 9 — pressure
  s.line = 12;
  sim.snap(
    "g-pressure",
    "Allocation pressure triggers GC",
    "GC doesn't run when variables go out of scope — it runs when the allocator feels pressure, typically when the nursery fills up. The engine decides *now* is the moment, and briefly pauses JavaScript to collect. Enter mark & sweep.",
    [],
  );

  // 10 — mark roots
  s.gcPhase = "mark";
  sim.obj("arrKept").rootRef = true;
  sim.obj("fnChurn").rootRef = true;
  sim.obj("arrKept").marked = true;
  sim.obj("fnChurn").marked = true;
  sim.snap(
    "g-mark1",
    "MARK: start from the roots",
    "The mark phase begins at the root set — the global frame pulses, and everything it directly references gets marked live: the `kept` array and the `churn` function. Marking is a graph traversal; these are its starting nodes.",
    ["global", "arrKept", "fnChurn"],
  );

  // 11 — trace
  sim.obj("save2").marked = true;
  sim.obj("save4").marked = true;
  sim.snap(
    "g-mark2",
    "MARK: follow every arrow",
    "Now the collector chases references outward from every marked object: `kept[0]` leads to save #2, `kept[1]` leads to save #4 — marked. The junk objects and the odd saves receive no visit, because no path from a root reaches them.",
    ["save2", "save4"],
  );

  // 12 — doomed
  for (const id of ["junk1", "junk2", "junk3", "junk4", "save1", "save3"]) {
    sim.obj(id).doomed = true;
  }
  sim.snap(
    "g-doomed",
    "Condemned: the unmarked",
    "Marking is done, and everything still unmarked is *provably* unreachable — the program has no possible way to use these six objects again. They're condemned. Note the collector never asks 'is this old?' or 'is this out of scope?' — only 'can anything reach it?'.",
    ["junk1", "junk2", "junk3", "junk4", "save1", "save3"],
  );

  // 13 — sweep
  s.gcPhase = "sweep";
  s.heap = s.heap.filter((o) => !o.doomed);
  sim.snap(
    "g-sweep",
    "SWEEP: reclaim the dead",
    "The sweep phase reclaims every condemned object's memory and returns it to the allocator's free lists. Six objects vanish; the four survivors remain untouched. In a moving collector the survivors would also be compacted together to fight fragmentation.",
    ["arrKept", "save2", "save4"],
  );

  // 14 — after
  s.gcPhase = "idle";
  sim.obj("arrKept").rootRef = false;
  sim.obj("fnChurn").rootRef = false;
  for (const o of s.heap) o.marked = false;
  sim.snap(
    "g-after",
    "Life resumes — most objects die young",
    "JavaScript resumes as if nothing happened. One honest note: in real V8 this young garbage would be handled by the *Scavenger*, a fast copying collector for the nursery, and only long-lived survivors get promoted to old space, where full mark-sweep-compact runs. The generational bet — most objects die young — is exactly what this program demonstrated.",
    [],
  );

  return sim.steps;
}

/* ------------------------------------------------------------------ */

export const SCENARIOS: JsScenario[] = [
  {
    id: "closures",
    label: "Closures",
    source: { title: "counter.js", language: "js", code: CLOSURES_CODE },
    steps: buildClosures(),
  },
  {
    id: "gc",
    label: "Garbage collection",
    source: { title: "churn.js", language: "js", code: GC_CODE },
    steps: buildGc(),
  },
];
