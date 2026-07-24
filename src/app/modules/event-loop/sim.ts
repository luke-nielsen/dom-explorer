import type { SimStep, SourceSample } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* State model — a full snapshot per step so the timeline is a pure    */
/* function of the index and rewinding always works.                   */
/* ------------------------------------------------------------------ */

export interface Chip {
  id: string;
  label: string;
  icon: string;
  note?: string;
}

export type Pointer = "task" | "micro" | "raf" | "render" | "idle";

export interface ELState {
  line: number | null;
  stack: Chip[]; // bottom first
  webApis: Chip[];
  taskQueue: Chip[];
  microtaskQueue: Chip[];
  rafQueue: Chip[];
  consoleOutput: string[];
  pointer: Pointer;
  rendering: boolean;
  /** Promise reactions registered but not yet queued (their promise is pending). */
  pendingReactions: { on: string; willRun: string }[];
}

export type ELStep = SimStep & { state: ELState };

export interface ELScenario {
  id: string;
  label: string;
  source: SourceSample[];
  /** Console lines in final order — powers the predict-the-output panel. */
  finalOutput: string[];
  steps: ELStep[];
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function inspectOf(s: ELState): unknown {
  return {
    stack: s.stack.map((c) => c.label).reverse(), // top frame first
    webApis: s.webApis.map((c) => `${c.label}${c.note ? ` (${c.note})` : ""}`),
    taskQueue: s.taskQueue.map((c) => c.label),
    microtaskQueue: s.microtaskQueue.map((c) => c.label),
    rafQueue: s.rafQueue.map((c) => c.label),
    consoleOutput: [...s.consoleOutput],
    loopPointer: s.pointer,
    rendering: s.rendering,
    ...(s.pendingReactions.length
      ? {
          pendingPromiseReactions: s.pendingReactions.map(
            (r) => `${r.willRun} — waiting on ${r.on}`,
          ),
        }
      : {}),
  };
}

class Sim {
  state: ELState = {
    line: null,
    stack: [],
    webApis: [],
    taskQueue: [],
    microtaskQueue: [],
    rafQueue: [],
    consoleOutput: [],
    pointer: "task",
    rendering: false,
    pendingReactions: [],
  };
  steps: ELStep[] = [];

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
}

const chip = (id: string, label: string, icon: string, note?: string): Chip => ({
  id,
  label,
  icon,
  note,
});

/* ------------------------------------------------------------------ */
/* Scenario A — the classic interview question                         */
/* ------------------------------------------------------------------ */

const CLASSIC_CODE = `console.log("start");

setTimeout(() => {
  console.log("timeout");
}, 0);

Promise.resolve()
  .then(() => console.log("promise 1"))
  .then(() => console.log("promise 2"));

console.log("end");`;

function buildClassic(): ELStep[] {
  const sim = new Sim();
  const s = sim.state;

  const script = chip("a-script", "script", "📜");
  const timeoutCb = chip("a-timeout", 'cb: log "timeout"', "⏱");
  const then1 = chip("a-then1", 'then #1: log "promise 1"', "🔗");
  const then2 = chip("a-then2", 'then #2: log "promise 2"', "🔗");
  const log = (id: string, what: string) => chip(id, `console.log(${what})`, "🖨");

  s.taskQueue.push(script);
  sim.snap(
    "a-arrive",
    "A script arrives as a task",
    "Everything the browser runs for you — scripts, timer callbacks, click handlers — arrives as a *task*. Our whole script is sitting in the task queue right now, waiting for the event loop to pick it. Before we run it: care to predict the console output? Open the crystal-ball panel on the stage.",
  );

  s.taskQueue = [];
  s.stack.push(script);
  s.line = 1;
  s.pointer = "task";
  sim.snap(
    "a-run",
    "The loop picks the task",
    "The event loop's job is brutally simple: take one task, run it to completion on the call stack, then check the other queues. No task can interrupt another — JavaScript is single-threaded, and this script now owns the thread.",
  );

  s.stack.push(log("a-log1", '"start"'));
  s.consoleOutput.push("start");
  sim.snap(
    "a-log-start",
    'console.log("start")',
    "Line 1 is plain synchronous code: push a frame, print, pop. First output chip lands — no queues involved.",
  );

  s.stack = [script, chip("a-st", "setTimeout(cb, 0)", "⏱")];
  s.line = 3;
  s.webApis.push({ ...timeoutCb, note: "timer: 0 ms" });
  sim.snap(
    "a-settimeout",
    "setTimeout hands off to the browser",
    "setTimeout isn't part of the JavaScript engine at all — it's a Web API. The callback is handed to the browser's timer machinery on the API shelf, the timer is armed for 0 ms, and setTimeout itself returns instantly. Nothing about that 0 means 'now'.",
  );

  s.stack = [script];
  s.webApis = [];
  s.taskQueue.push(timeoutCb);
  sim.snap(
    "a-timer-fires",
    "The timer fires… into the queue",
    "Zero milliseconds elapse immediately, so the timer fires while our script is still running. But the callback can't jump onto a busy stack — it's posted to the *task queue*, where it must wait for the current task and everything more urgent to finish.",
  );

  s.line = 8;
  s.microtaskQueue.push(then1);
  s.pendingReactions.push({ on: "promise #2 (pending)", willRun: then2.label });
  sim.snap(
    "a-promise",
    "Promise.resolve().then(…)",
    "Promise.resolve() is *already fulfilled*, so attaching `.then` enqueues its reaction straight onto the **microtask queue** — a completely different, higher-priority queue. The second `.then` attaches to the still-pending promise returned by the first, so it registers a reaction but queues nothing yet.",
  );

  s.line = 11;
  s.stack = [script, log("a-log2", '"end"')];
  s.consoleOutput.push("end");
  sim.snap(
    "a-log-end",
    'console.log("end")',
    "The script barrels on synchronously and prints 'end'. Look at the scoreboard: two chips printed, one callback parked in the task queue, one microtask waiting. Now the interesting part begins.",
  );

  s.stack = [];
  s.line = null;
  s.pointer = "micro";
  sim.snap(
    "a-script-done",
    "Task done → microtask checkpoint",
    "The script's frame pops and the stack is empty — that triggers a *microtask checkpoint*. The rule the whole web relies on: before the loop touches another task or renders a single pixel, it drains the microtask queue **completely**.",
  );

  s.microtaskQueue = [];
  s.stack = [then1];
  s.line = 8;
  s.consoleOutput.push("promise 1");
  s.microtaskQueue.push(then2);
  s.pendingReactions = [];
  sim.snap(
    "a-micro1",
    "Microtask 1 runs — and spawns another",
    "The first `.then` callback runs and logs 'promise 1'. Its return value fulfills promise #2, so the second reaction is enqueued as a new microtask — and because the checkpoint drains until *empty*, it will run in this very same drain, not later.",
  );

  s.stack = [then2];
  s.microtaskQueue = [];
  s.line = 9;
  s.consoleOutput.push("promise 2");
  sim.snap(
    "a-micro2",
    "Microtask 2 runs",
    "'promise 2' prints. Notice the timeout callback has been sitting in the task queue this whole time, repeatedly leapfrogged. Microtasks that keep spawning microtasks could starve it forever — that's real, and it also blocks rendering.",
  );

  s.stack = [];
  s.line = null;
  s.pointer = "render";
  s.rendering = true;
  sim.snap(
    "a-render",
    "A rendering opportunity",
    "Microtasks drained, so the browser may now *update the rendering*: run rAF callbacks (none registered), then style → layout → paint → composite. Honest note: this happens at most once per display frame, and the browser skips it entirely if nothing visual changed.",
  );

  s.rendering = false;
  s.pointer = "task";
  s.taskQueue = [];
  s.stack = [timeoutCb];
  s.line = 4;
  sim.snap(
    "a-task2",
    "Finally: the timeout task",
    "Only now does the loop return to the task queue and pick up our 0 ms timeout. It waited behind the rest of the script, an entire microtask drain, and a rendering opportunity. `setTimeout(fn, 0)` means 'not sooner than the next task turn' — never 'now'.",
  );

  s.consoleOutput.push("timeout");
  s.stack = [timeoutCb, log("a-log3", '"timeout"')];
  sim.snap(
    "a-timeout-log",
    'console.log("timeout")',
    "The callback logs 'timeout' — dead last, despite being scheduled with a delay of zero on line 3. The delay you pass to setTimeout is a *minimum*, gated by the queue.",
  );

  s.stack = [];
  s.line = null;
  s.pointer = "micro";
  sim.snap(
    "a-micro-check",
    "Checkpoint after every task",
    "Every task ends the same way: another microtask checkpoint. It's empty this time, so it costs nothing. This after-every-task rule is why `promise.then` is the reliable way to run 'immediately after the current work'.",
  );

  s.pointer = "idle";
  sim.snap(
    "a-idle",
    "Final order: sync → micro → task",
    "Final output: start, end, promise 1, promise 2, timeout. The whole exhibit in one sentence: synchronous code first, then *all* microtasks, then maybe a frame, then the next task. Check it against your prediction!",
  );

  return sim.steps;
}

/* ------------------------------------------------------------------ */
/* Scenario B — async/await desugared                                  */
/* ------------------------------------------------------------------ */

const AWAIT_CODE = `async function main() {
  console.log("main: start");
  await Promise.resolve();
  console.log("main: resumed");
}

console.log("script: start");
main();
Promise.resolve().then(() => {
  console.log("then callback");
});
console.log("script: end");`;

const AWAIT_DESUGARED = `// roughly what the engine does with \`await\`:
function main() {
  console.log("main: start");
  // everything AFTER the await becomes a
  // continuation, scheduled as a microtask
  // when the awaited promise settles:
  return Promise.resolve().then(() => {
    console.log("main: resumed");
  });
}`;

function buildAwait(): ELStep[] {
  const sim = new Sim();
  const s = sim.state;

  const script = chip("b-script", "script", "📜");
  const mainC = chip("b-main", "main()", "ƒ");
  const cont = chip("b-cont", "resume main() after await", "⏸");
  const thenCb = chip("b-then", 'then: log "then callback"', "🔗");
  const log = (id: string, what: string) => chip(id, `console.log(${what})`, "🖨");

  s.taskQueue.push(script);
  sim.snap(
    "b-arrive",
    "async/await under the hood",
    "async/await is promises wearing nicer clothes — there is no fifth queue for it. The trick to watch for: at each `await`, the *rest of the function* is captured as a continuation and scheduled as a microtask. Predictions welcome before we start.",
  );

  s.taskQueue = [];
  s.stack = [script];
  s.line = 7;
  sim.snap(
    "b-run",
    "The script task runs",
    "The loop picks the script task. Declaring `async function main` on lines 1–5 just creates a function object; nothing runs yet.",
  );

  s.stack = [script, log("b-log1", '"script: start"')];
  s.consoleOutput.push("script: start");
  sim.snap(
    "b-log1",
    'console.log("script: start")',
    "Plain synchronous logging. So far the async keyword has changed nothing at all.",
  );

  s.stack = [script, mainC];
  s.line = 2;
  sim.snap(
    "b-call",
    "main() runs synchronously!",
    "Here's the most-missed fact about async functions: calling one runs its body **synchronously** on the current stack, right up to the first `await`. main()'s frame is pushed like any normal call.",
  );

  s.stack = [script, mainC, log("b-log2", '"main: start"')];
  s.consoleOutput.push("main: start");
  sim.snap(
    "b-log2",
    'console.log("main: start")',
    "Proof: 'main: start' prints immediately, before main's caller even finishes. No queue was involved to get here.",
  );

  s.stack = [script];
  s.line = 3;
  s.microtaskQueue.push(cont);
  sim.snap(
    "b-await",
    "await: suspend & schedule",
    "Line 3 awaits an already-fulfilled promise. main() *suspends*: its frame pops off the stack, and the remainder of the function — line 4 onward — is packaged as a continuation and enqueued on the microtask queue. (Since 2019, awaiting a native resolved promise costs exactly one microtask tick, not three.)",
  );

  s.line = 9;
  s.microtaskQueue.push(thenCb);
  sim.snap(
    "b-then",
    ".then joins the same queue",
    "Back in the script, line 9 attaches `.then` to another already-fulfilled promise, so its callback is enqueued too — *behind* main's continuation. The microtask queue is strictly FIFO: whoever queued first, runs first.",
  );

  s.line = 12;
  s.stack = [script, log("b-log3", '"script: end"')];
  s.consoleOutput.push("script: end");
  sim.snap(
    "b-log3",
    'console.log("script: end")',
    "The script finishes its synchronous work. Note the ordering trap this scenario exists for: 'script: end' prints *before* 'main: resumed', because the code after an await always waits for at least one microtask turn.",
  );

  s.stack = [];
  s.line = null;
  s.pointer = "micro";
  sim.snap(
    "b-script-done",
    "Stack empty → drain microtasks",
    "The script task is done, so the loop performs its microtask checkpoint. Two jobs are waiting; both will run to completion before any task or any rendering.",
  );

  s.microtaskQueue = [thenCb];
  s.stack = [{ ...mainC, label: "main() — resumed at line 4", id: "b-main-2" }];
  s.line = 4;
  s.consoleOutput.push("main: resumed");
  sim.snap(
    "b-micro1",
    "main() is resumed mid-function",
    "The continuation runs: a frame for main is pushed again and execution resumes *in the middle of the function*, at line 4 — generator-style suspension is built into async functions. 'main: resumed' prints, main returns, and its own promise fulfills (nobody is listening to it).",
  );

  s.microtaskQueue = [];
  s.stack = [thenCb];
  s.line = 10;
  s.consoleOutput.push("then callback");
  sim.snap(
    "b-micro2",
    "The .then callback runs",
    "Second microtask: 'then callback' prints. Same drain, strict FIFO order. If this callback had awaited something, the cycle would repeat — each await is one more trip through this queue.",
  );

  s.stack = [];
  s.line = null;
  s.pointer = "render";
  s.rendering = true;
  sim.snap(
    "b-render",
    "Then, maybe, a frame",
    "With the microtask queue empty the browser gets its rendering opportunity. Nothing visual changed here, so a real browser would skip the paint — but the *slot* in the loop is exactly here, after microtasks, before the next task.",
  );

  s.rendering = false;
  s.pointer = "idle";
  sim.snap(
    "b-idle",
    "Order: sync body → continuation → then",
    "Final output: script: start, main: start, script: end, main: resumed, then callback. Remember the two rules: an async function runs synchronously to its first await, and everything after an await is a microtask continuation.",
  );

  return sim.steps;
}

/* ------------------------------------------------------------------ */
/* Scenario C — rAF and the render pipeline                            */
/* ------------------------------------------------------------------ */

const RAF_CODE = `setTimeout(() => {
  console.log("timeout");
}, 0);

requestAnimationFrame(() => {
  console.log("raf");
});

queueMicrotask(() => {
  console.log("microtask");
});

console.log("sync");`;

function buildRaf(): ELStep[] {
  const sim = new Sim();
  const s = sim.state;

  const script = chip("r-script", "script", "📜");
  const timeoutCb = chip("r-timeout", 'cb: log "timeout"', "⏱");
  const rafCb = chip("r-raf", 'rAF cb: log "raf"', "🎞");
  const microCb = chip("r-micro", 'microtask: log "microtask"', "✳");
  const log = (id: string, what: string) => chip(id, `console.log(${what})`, "🖨");

  s.taskQueue.push(script);
  sim.snap(
    "r-arrive",
    "Four destinations, one script",
    "This script schedules work into *four different places*: the task queue, the rAF queue, the microtask queue, and plain synchronous execution. Where rendering fits between them is the point of this scenario. Predict the order before pressing play!",
  );

  s.taskQueue = [];
  s.stack = [script, chip("r-st", "setTimeout(cb, 0)", "⏱")];
  s.line = 1;
  s.webApis.push({ ...timeoutCb, note: "timer: 0 ms" });
  sim.snap(
    "r-settimeout",
    "Timer armed on the API shelf",
    "Line 1 hands a callback to the browser's timer. As before, 0 ms is a minimum, not a promise of immediacy.",
  );

  s.stack = [script];
  s.webApis = [];
  s.taskQueue.push(timeoutCb);
  sim.snap(
    "r-timer-fires",
    "…and immediately fires into the task queue",
    "The 0 ms timer expires at once and its callback takes a seat in the task queue. Keep an eye on it — it's about to be overtaken by everything else in the program.",
  );

  s.line = 5;
  s.stack = [script, chip("r-rafcall", "requestAnimationFrame(cb)", "🎞")];
  s.rafQueue.push(rafCb);
  sim.snap(
    "r-raf",
    "rAF joins the *frame* queue",
    "requestAnimationFrame does NOT use the task queue. Its callback is registered for the *next rendering update*, in a dedicated list the browser flushes once per frame, right before style and layout. That's why rAF is the correct home for animation code.",
  );

  s.line = 9;
  s.stack = [script, chip("r-qmcall", "queueMicrotask(cb)", "✳")];
  s.microtaskQueue.push(microCb);
  sim.snap(
    "r-qm",
    "queueMicrotask: straight to the VIP line",
    "queueMicrotask is the direct API to the microtask queue — same queue Promise reactions use, no promise wrapper needed. It will run at the next checkpoint, before any task and before any frame.",
  );

  s.line = 13;
  s.stack = [script, log("r-log1", '"sync"')];
  s.consoleOutput.push("sync");
  sim.snap(
    "r-sync",
    'console.log("sync")',
    "Synchronous code always wins the race — 'sync' prints first while three callbacks sit in three different queues, each with a different priority.",
  );

  s.stack = [];
  s.line = null;
  s.pointer = "micro";
  sim.snap(
    "r-script-done",
    "Checkpoint: microtasks first",
    "The script task ends and the microtask checkpoint fires. Microtasks outrank both the pending frame and the pending task — they always run in the gap right here.",
  );

  s.microtaskQueue = [];
  s.stack = [microCb];
  s.line = 10;
  s.consoleOutput.push("microtask");
  sim.snap(
    "r-micro",
    "The microtask runs",
    "'microtask' prints second. If this callback queued more microtasks, they'd *all* run before the frame — which is exactly how a microtask loop can starve rendering and freeze a page.",
  );

  s.stack = [];
  s.line = null;
  s.pointer = "raf";
  sim.snap(
    "r-frame-due",
    "vsync! A frame is due",
    "The display's vsync signal arrives — at 60 Hz, one every ~16.7 ms — and the browser decides to update the rendering. First item on the frame's agenda: flush the rAF queue, so animation code runs with the freshest possible timing, right before style and layout.",
  );

  s.rafQueue = [];
  s.stack = [rafCb];
  s.line = 6;
  s.consoleOutput.push("raf");
  sim.snap(
    "r-raf-run",
    "The rAF callback runs",
    "'raf' prints third. Anything this callback writes to the DOM or to styles gets picked up by the very next pipeline stages — zero wasted frames, no tearing between JS state and painted pixels.",
  );

  s.stack = [];
  s.line = null;
  s.pointer = "render";
  s.rendering = true;
  sim.snap(
    "r-render",
    "style → layout → paint → composite",
    "Now the pipeline proper: recompute styles, lay out geometry, paint display lists, and composite layers on the GPU. This entire strip runs at most once per vsync — the event loop guards its entrance.",
  );

  s.rendering = false;
  s.pointer = "task";
  s.taskQueue = [];
  s.stack = [timeoutCb];
  s.line = 2;
  s.consoleOutput.push("timeout");
  sim.snap(
    "r-task2",
    "The timer task, at last",
    "After the frame, the loop returns to the task queue and runs the timeout: 'timeout' prints last. Honest caveat: whether a 0 ms timer lands before or after a given frame depends on when vsync falls — in this run the frame was due first, which is the common case for work scheduled just before a frame boundary.",
  );

  s.stack = [];
  s.line = null;
  s.pointer = "idle";
  sim.snap(
    "r-idle",
    "sync → microtask → rAF → render → task",
    "Final order: sync, microtask, raf, timeout — with the pixel pipeline sandwiched between rAF and the timer. That one line is your mental model for scheduling anything on the web.",
  );

  return sim.steps;
}

/* ------------------------------------------------------------------ */

export const EL_SCENARIOS: ELScenario[] = [
  {
    id: "classic",
    label: "The classic",
    source: [{ title: "classic.js", language: "js", code: CLASSIC_CODE }],
    finalOutput: ["start", "end", "promise 1", "promise 2", "timeout"],
    steps: buildClassic(),
  },
  {
    id: "await",
    label: "async/await",
    source: [
      { title: "await.js", language: "js", code: AWAIT_CODE },
      { title: "await — desugared", language: "js", code: AWAIT_DESUGARED },
    ],
    finalOutput: [
      "script: start",
      "main: start",
      "script: end",
      "main: resumed",
      "then callback",
    ],
    steps: buildAwait(),
  },
  {
    id: "raf",
    label: "rAF & render",
    source: [{ title: "frame.js", language: "js", code: RAF_CODE }],
    finalOutput: ["sync", "microtask", "raf", "timeout"],
    steps: buildRaf(),
  },
];
